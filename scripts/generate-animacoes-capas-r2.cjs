const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');

const CATALOG_PATH = path.resolve(__dirname, '../src/data/animacoesCatalog.json');
const HOME_CATALOG_PATH = path.resolve(__dirname, '../src/data/animacoesHomeCatalog.json');

const R2_CONFIG = {
  endpoint: 'https://f654819db5e99f6d7f9475abf6e3f834.r2.cloudflarestorage.com',
  accessKeyId: '199f43b3ef1e89db1506e45430cb4660',
  secretAccessKey: '6ac079b15bc8f24d9bbeacdf5bbb7ad9ead1b1caa96eafe1ba1b75d15200c6bc',
  bucket: 'estudos-juridicos-midias',
  publicBase: 'https://pub-571d075cadcb4d2196a6545456271ce4.r2.dev',
};

const s3 = new S3Client({
  region: 'auto',
  endpoint: R2_CONFIG.endpoint,
  credentials: {
    accessKeyId: R2_CONFIG.accessKeyId,
    secretAccessKey: R2_CONFIG.secretAccessKey,
  },
});

const CHROME_PATHS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];

function findChrome() {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Edge não encontrado');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
    this.events = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.events.has(msg.method)) {
        for (const fn of this.events.get(msg.method)) fn(msg.params);
      }
    });
  }

  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout aguardando ${method}`)), timeoutMs);
      const list = this.events.get(method) || [];
      const handler = (params) => {
        clearTimeout(timer);
        this.events.set(
          method,
          (this.events.get(method) || []).filter((h) => h !== handler)
        );
        resolve(params);
      };
      list.push(handler);
      this.events.set(method, list);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function launchBrowser(port = 9231) {
  const chromePath = findChrome();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-capas-'));
  const proc = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1080,1500',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const pageTarget = targets.find((t) => t.type === 'page');
      if (pageTarget?.webSocketDebuggerUrl) {
        return { proc, userDataDir, wsUrl: pageTarget.webSocketDebuggerUrl };
      }
    } catch {}
    await sleep(250);
  }
  proc.kill();
  throw new Error('Timeout iniciando Chrome CDP');
}

async function captureScenePng(client, url) {
  const loadPromise = client.once('Page.loadEventFired', 25000);
  await client.send('Page.navigate', { url });
  await loadPromise;
  await sleep(600);

  // Inicia a animação clicando em #bigplay (ou .bigplay) para remover o botão e rodar a cena
  await client.send('Runtime.evaluate', {
    expression: `(() => {
      const bp = document.querySelector('#bigplay, .bigplay');
      if (bp) bp.click();
      // Avança para ~3.5s se houver botão de capítulo ou timeline, senão deixa tocar
      const chaps = document.querySelectorAll('#chaps button, .chaps button');
      if (chaps && chaps.length > 1) {
        // O capítulo 0 já mostra a cena inicial; se quiser cena viva após 3s, deixamos rodar
      }
      return true;
    })()`,
    returnByValue: true,
  });

  // Aguarda 3.5 segundos de animação para capturar uma cena viva (sem botão de play)
  await sleep(3500);

  const canvasRes = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.querySelector('#stage') || document.querySelector('canvas');
      if (!c || c.width === 0 || c.height === 0) return null;
      return c.toDataURL('image/png');
    })()`,
    returnByValue: true,
  });

  const dataUrl = canvasRes?.result?.value;
  if (dataUrl && typeof dataUrl === 'string' && dataUrl.startsWith('data:image/png;base64,')) {
    return Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
  }

  // Fallback: screenshot da viewport
  const shot = await client.send('Page.captureScreenshot', { format: 'png' });
  return Buffer.from(shot.data, 'base64');
}

async function uploadToR2(key, body, contentType) {
  await s3.send(
    new PutObjectCommand({
      Bucket: R2_CONFIG.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
  return `${R2_CONFIG.publicBase}/${key}`;
}

async function main() {
  const args = process.argv.slice(2);
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : Infinity;
  const dryRun = args.includes('--dry-run');
  const testOutArg = args.find((a) => a.startsWith('--test-out='));
  const testOutDir = testOutArg ? testOutArg.split('=')[1] : null;

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const targets = catalog.filter((item) => !item.capaR2Url && item.htmlR2Url);
  console.log(`Total no catálogo: ${catalog.length} | Sem capa: ${targets.length}`);

  const toProcess = targets.slice(0, limit);
  if (toProcess.length === 0) {
    console.log('Nenhuma animação sem capa encontrada.');
    return;
  }

  const { proc, userDataDir, wsUrl } = await launchBrowser();
  const client = new CDPClient(wsUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');

  let updated = 0;
  try {
    for (let i = 0; i < toProcess.length; i++) {
      const item = toProcess[i];
      const prefixUrl = item.htmlR2Url.replace(/\/index\.html$/, '');
      const r2Prefix = prefixUrl.replace(`${R2_CONFIG.publicBase}/`, '');
      console.log(`[${i + 1}/${toProcess.length}] Capturando: ${item.slug}`);

      const pngBuf = await captureScenePng(client, item.htmlR2Url);
      const capaWebp = await sharp(pngBuf)
        .resize({ width: 910, withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();
      const thumbWebp = await sharp(pngBuf)
        .resize({ width: 320 })
        .webp({ quality: 80 })
        .toBuffer();

      if (testOutDir) {
        fs.mkdirSync(testOutDir, { recursive: true });
        fs.writeFileSync(path.join(testOutDir, `${item.slug}-capa.webp`), capaWebp);
        fs.writeFileSync(path.join(testOutDir, `${item.slug}-thumb.webp`), thumbWebp);
        console.log(`  Salvo localmente em ${testOutDir} (${capaWebp.length}B / ${thumbWebp.length}B)`);
      }

      if (!dryRun) {
        const capaUrl = await uploadToR2(`${r2Prefix}/capa.webp`, capaWebp, 'image/webp');
        const thumbUrl = await uploadToR2(`${r2Prefix}/capa-thumb.webp`, thumbWebp, 'image/webp');
        item.capaR2Url = capaUrl;
        item.capaThumbR2Url = thumbUrl;
        updated++;
        console.log(`  R2 OK: ${capaUrl}`);

        // Salva progresso incremental a cada 5 itens
        if (updated % 5 === 0) {
          fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
        }
      }
    }
  } finally {
    client.close();
    proc.kill();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  if (!dryRun && updated > 0) {
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
    const homeItems = catalog.map((c) => ({
      slug: c.slug,
      titulo: c.titulo,
      tituloHtml: c.tituloHtml,
      categoria: c.categoria,
      artigoRef: c.artigoRef,
      exameRef: c.exameRef,
      capaR2Url: c.capaR2Url,
      capaThumbR2Url: c.capaThumbR2Url,
    }));
    fs.writeFileSync(HOME_CATALOG_PATH, JSON.stringify(homeItems, null, 2), 'utf8');
    console.log(`Catálogos atualizados! ${updated} capas geradas e enviadas ao R2.`);
  }
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
