const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT_DRIVE_FOLDER_ID = '1LpvdaUV4uulq52o2K3PbkjAEvJePIP4K';
const DESKTOP_OUT_DIR = 'C:/Users/ext_wpereira/Desktop/Animacoes 27 do 11 - OAB';
const WORK_DIR = 'C:/Users/ext_wpereira/.gemini/antigravity/brain/dd21ad5e-0e2e-4bc6-b4ba-29d49b970504/scratch/animacoes_work';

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

const CLASSIFICATION_MAP = {
  'OAB XLVI Q13': { area: 'Direito Constitucional', tema: 'Controle de Constitucionalidade (ADI)' },
  'OAB XLVI Q11': { area: 'Direito Constitucional', tema: 'Habeas Data' },
  'OAB XLII Q14': { area: 'Direito Constitucional', tema: 'Intervenção Federal' },
  'OAB XLIV Q34': { area: 'Direito Administrativo', tema: 'Improbidade Administrativa' },
  'OAB XLV Q34':  { area: 'Direito Administrativo', tema: 'Licitações' },
  'OAB XL Q27':   { area: 'Direito Tributário', tema: 'ITBI' },
  'OAB XLIV Q26': { area: 'Direito Tributário', tema: 'Imunidade Tributária' },
  'OAB XLIV Q41': { area: 'Direito Civil & Consumidor', tema: 'Direito de Família (Paternidade)' },
  'OAB XLIV Q45': { area: 'Direito Civil & Consumidor', tema: 'Superendividamento (CDC)' },
  'OAB XLIII Q46':{ area: 'Direito Civil & Consumidor', tema: 'Vício do Serviço e Turismo (CDC)' },
  'OAB XLII Q45': { area: 'Direito Civil & Consumidor', tema: 'Propriedade Industrial (Empresarial)' },
  'OAB XLIII Q51':{ area: 'Direito Processual Civil', tema: 'Litisconsórcio' },
  'OAB XLI Q53':  { area: 'Direito Processual Civil', tema: 'Tutela de Urgência' },
  'OAB XLIV Q60': { area: 'Direito Penal', tema: 'Arrependimento Posterior' },
  'OAB XLV Q60':  { area: 'Direito Penal', tema: 'Lei Penal no Tempo' },
  'OAB XIX Q47':  { area: 'Direito Penal', tema: 'Caso Clássico (Balança da Feira)' },
  'OAB XLIII Q69':{ area: 'Direito Previdenciário', tema: 'Auxílio por Incapacidade Temporária' },
  'OAB XLII Q69': { area: 'Direito Previdenciário', tema: 'Pensão por Morte' },
  'OAB XLIV Q5':  { area: 'Ética Profissional (EOAB)', tema: 'Honorários Advocatícios' },
  'OAB XLIII Q7': { area: 'Ética Profissional (EOAB)', tema: 'Prerrogativas do Advogado' },
  'OAB XLVI Q31': { area: 'Direito Administrativo', tema: 'Desapropriação' },
  'OAB XLVI Q68': { area: 'Direito Penal', tema: 'Contrabando' },
  'OAB XLVII Q38':{ area: 'Direito Civil & Consumidor', tema: 'Condomínio' },
  'OAB XLVII Q59':{ area: 'Direito Penal', tema: 'Furto Qualificado' },
  'OAB XLVII Q62':{ area: 'Direito Penal', tema: 'Crimes contra a Honra' },
  'OAB XLVII Q73':{ area: 'Direito do Trabalho', tema: 'Estabilidade da Gestante' },
  'OAB XVI Q62':  { area: 'Direito Penal', tema: 'Estado de Necessidade' },
};

function inferAreaTema(baseName) {
  const s = baseName.toLowerCase();
  if (/trabalho|clt|gestante|fgts|rescis|justa causa|férias|jornada|empregado|empregador/.test(s))
    return { area: 'Direito do Trabalho', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/penal|furto|roubo|homicidio|homicídio|calunia|calúnia|injuria|injúria|contrabando|arrependimento|necessidade|legitima|legítima|crime|prisão|prisao|pena/.test(s))
    return { area: 'Direito Penal', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/processo penal|inquérito|inquerito|audiência|audiencia|recurso em sentido|apelação criminal/.test(s))
    return { area: 'Direito Processual Penal', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/constituc|adi\b|adpf|habeas|intervenção|intervencao|mandado de segurança/.test(s))
    return { area: 'Direito Constitucional', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/administrat|licita|improbidade|desapropria|servidor público|ato administrativo/.test(s))
    return { area: 'Direito Administrativo', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/tribut|imunidade|itbi|icms|iss|iptu|irpf|imposto|taxa/.test(s))
    return { area: 'Direito Tributário', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/previdenc|pensão|pensao|auxílio|auxilio|aposentadoria|inss/.test(s))
    return { area: 'Direito Previdenciário', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/ética|etica|prerrogativa|honorários|honorarios|estatuto da oab/.test(s))
    return { area: 'Ética Profissional (EOAB)', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/processo civil|litiscons|tutela|agravo|apelação|contestação|execução/.test(s))
    return { area: 'Direito Processual Civil', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  if (/civil|consumidor|família|familia|paternidade|condomínio|condominio|contrato|superendividamento|usucapi/.test(s))
    return { area: 'Direito Civil & Consumidor', tema: baseName.split(' - ').slice(1).join(' - ') || 'Geral' };
  return { area: 'Outras Áreas', tema: 'Geral' };
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sanitizeWinName(str) {
  return String(str || '').replace(/[<>:"/\\|?*]/g, '-').trim();
}

async function listPublicDriveFolder(folderId) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${folderId}#list`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  const html = await res.text();
  const items = [];
  const seen = new Set();

  // embeddedfolderview contém links /file/d/<ID>/view e títulos em .flip-entry-title
  const entryRe = /id="entry-([a-zA-Z0-9_-]{20,45})"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/gi;
  let m;
  while ((m = entryRe.exec(html)) !== null) {
    const [, id, rawTitle] = m;
    const name = rawTitle.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
    if (!seen.has(id)) {
      seen.add(id);
      items.push({ id, name });
    }
  }
  return items;
}

async function downloadPublicDriveFile(fileId, retries = 3) {
  const url = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0) return buf;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  return null;
}

async function r2Exists(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function uploadToR2(key, body, contentType, skipIfExists = true) {
  if (skipIfExists && (await r2Exists(key))) {
    return `${R2_CONFIG.publicBase}/${key}`;
  }
  await s3.send(
    new PutObjectCommand({
      Bucket: R2_CONFIG.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000',
    }),
  );
  return `${R2_CONFIG.publicBase}/${key}`;
}

function detectAudioExt(buf, mimeHint) {
  if (buf.slice(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
    return { ext: 'mp3', contentType: 'audio/mpeg' };
  }
  if (buf.slice(0, 4).toString('ascii') === 'RIFF') return { ext: 'wav', contentType: 'audio/wav' };
  if (buf.slice(0, 4).toString('ascii') === 'OggS') return { ext: 'ogg', contentType: 'audio/ogg' };
  if (mimeHint && mimeHint.includes('wav')) return { ext: 'wav', contentType: 'audio/wav' };
  return { ext: 'mp3', contentType: 'audio/mpeg' };
}

function classifyAudioFromContext(ctx, idx) {
  const keyMatch = ctx.match(/['"]([^'"\r\n]+\.(?:mp3|wav|ogg|m4a))['"]\s*:\s*['"]$/i);
  if (keyMatch) {
    const rawKey = keyMatch[1].replace(/^assets\//i, '');
    const base = path.basename(rawKey);
    if (/^sfx\//i.test(rawKey) || /^(amb-|bip|chirp|click|coin|ding|explosao|glitch|gritos|impacto|musica|page|pop|stamp|tick|whoosh|aviao|sfx)/i.test(base)) {
      return { tipo: 'ambiente', filename: base };
    }
    return { tipo: 'narracao', filename: base };
  }
  const idMatch = ctx.match(/id\s*=\s*["']([^"']+)["'][^>]*src\s*=\s*["']?$/i);
  if (idMatch) {
    const idClean = slugify(idMatch[1]);
    if (/^(amb|sfx|bg|musica)/i.test(idClean)) {
      return { tipo: 'ambiente', filename: `${idClean}.mp3` };
    }
    return { tipo: 'narracao', filename: `${idClean}.mp3` };
  }
  return { tipo: 'narracao', filename: `faixa-${idx}.mp3` };
}

function extractQuestionMetadata(html, baseName, area, tema) {
  const exameMatch = baseName.match(/^(OAB\s+[XVI0-9]+\s+Q\d+)/i);
  const exame = exameMatch ? exameMatch[1].toUpperCase() : 'OAB';

  const enuMatch = html.match(/id=["']enunciado["'][^>]*>([\s\S]*?)<\/div>/i);
  const enunciado = enuMatch
    ? enuMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : '';

  const alts = [];
  const altRe = /class=["']alt["'][^>]*>[\s\S]*?<b>\s*([A-E])\)?\s*<\/b>\s*([\s\S]*?)<\/button>/gi;
  let am;
  while ((am = altRe.exec(html)) !== null) {
    alts.push({
      letra: am[1].toUpperCase(),
      texto: am[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });
  }

  const gabMatch = html.match(/(?:gabarito|correta|answer)\s*[:=]\s*['"]([A-E])['"]/i);
  const gabarito = gabMatch ? gabMatch[1].toUpperCase() : null;

  return {
    titulo: baseName,
    exame,
    area,
    tema,
    gabarito,
    enunciado,
    alternativas: alts,
  };
}

async function main() {
  fs.mkdirSync(WORK_DIR, { recursive: true });
  fs.mkdirSync(DESKTOP_OUT_DIR, { recursive: true });

  console.log('1. Listando arquivos HTML públicos na pasta do Drive...');
  const rootItems = await listPublicDriveFolder(ROOT_DRIVE_FOLDER_ID);
  const htmlFiles = rootItems.filter((f) => f.name.toLowerCase().endsWith('.html'));
  console.log(`Encontrados ${htmlFiles.length} arquivos HTML.`);

  // Copia guia 00 - PADRÃO E GUIA para a Área de Trabalho
  const guiaDir = path.join(DESKTOP_OUT_DIR, '00 - PADRÃO E GUIA');
  fs.mkdirSync(guiaDir, { recursive: true });
  const guiaLocalPath = path.resolve(__dirname, '..', 'docs', 'PADRAO_ANIMACOES_QUESTOES.md');
  fs.copyFileSync(guiaLocalPath, path.join(guiaDir, 'PADRAO_ANIMACOES_QUESTOES.md'));

  const manifest = [];

  for (let i = 0; i < htmlFiles.length; i++) {
    const file = htmlFiles[i];
    const baseName = file.name.replace(/\.html$/i, '').trim();
    const prefixKey = Object.keys(CLASSIFICATION_MAP).find((k) =>
      baseName.toUpperCase().startsWith(k.toUpperCase()),
    );
    const { area, tema } = prefixKey
      ? CLASSIFICATION_MAP[prefixKey]
      : inferAreaTema(baseName);

    const areaSlug = slugify(area);
    const temaSlug = slugify(tema);
    const questaoSlug = slugify(baseName);
    const r2Prefix = `animacoes-questoes/${areaSlug}/${temaSlug}/${questaoSlug}`;

    console.log(`[${i + 1}/${htmlFiles.length}] ${baseName} -> ${area} / ${tema}`);

    const qWorkDir = path.join(WORK_DIR, questaoSlug);
    fs.mkdirSync(qWorkDir, { recursive: true });

    const qDesktopDir = path.join(
      DESKTOP_OUT_DIR,
      sanitizeWinName(area),
      sanitizeWinName(tema),
      sanitizeWinName(baseName),
    );
    const codigoDir = path.join(qDesktopDir, '01 - Codigo');
    const narDir = path.join(qDesktopDir, '02 - Sons', 'narracao');
    const ambDir = path.join(qDesktopDir, '02 - Sons', 'ambiente');
    const metaDir = path.join(qDesktopDir, '03 - Metadados');
    const capaDir = path.join(qDesktopDir, '04 - Capa');
    [codigoDir, narDir, ambDir, metaDir, capaDir].forEach((d) => fs.mkdirSync(d, { recursive: true }));

    // Baixa HTML (usa cache local se já baixado)
    const rawHtmlPath = path.join(qWorkDir, 'download');
    let htmlBuf;
    if (fs.existsSync(rawHtmlPath)) {
      htmlBuf = fs.readFileSync(rawHtmlPath);
    } else {
      htmlBuf = await downloadPublicDriveFile(file.id);
      fs.writeFileSync(rawHtmlPath, htmlBuf);
    }
    let html = htmlBuf.toString('utf8');
    const rawHtml = html;

    // Extrai áudios embutidos em base64 e separa em narracao vs ambiente
    const dataUriRe = /data:(application\/octet-stream|audio\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)/gi;
    const matches = [...rawHtml.matchAll(dataUriRe)];
    const hashToUrl = new Map();
    const narracaoUrls = [];
    const ambienteUrls = [];

    let audioIdx = 0;
    for (const m of matches) {
      const fullMatch = m[0];
      const mimeHint = m[1];
      const b64Clean = m[2].replace(/\s+/g, '');
      if (b64Clean.length < 200) continue;

      const buf = Buffer.from(b64Clean, 'base64');
      const isAudioHeader =
        mimeHint.startsWith('audio/') ||
        buf.slice(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) ||
        buf.slice(0, 4).toString('ascii') === 'RIFF' ||
        buf.slice(0, 4).toString('ascii') === 'OggS';
      if (!isAudioHeader) continue;

      audioIdx += 1;
      const hash = crypto.createHash('md5').update(buf).digest('hex').slice(0, 10);
      const ctx = rawHtml.slice(Math.max(0, m.index - 140), m.index);
      const { tipo, filename } = classifyAudioFromContext(ctx, audioIdx);
      const { ext, contentType } = detectAudioExt(buf, mimeHint);
      const finalFileName = filename.replace(/\.[^.]+$/, '') + `.${ext}`;

      let r2Url = hashToUrl.get(hash);
      if (!r2Url) {
        const r2Key = `${r2Prefix}/sons/${tipo}/${finalFileName}`;
        r2Url = await uploadToR2(r2Key, buf, contentType, true);
        hashToUrl.set(hash, r2Url);

        const targetDesktop = path.join(tipo === 'ambiente' ? ambDir : narDir, finalFileName);
        fs.writeFileSync(targetDesktop, buf);

        if (tipo === 'ambiente') ambienteUrls.push(r2Url);
        else narracaoUrls.push(r2Url);
      }

      html = html.split(fullMatch).join(r2Url);
    }

    // Salva na Área de Trabalho e sobe para o R2
    fs.writeFileSync(path.join(codigoDir, 'index.html'), html, 'utf8');
    const htmlR2Url = await uploadToR2(
      `${r2Prefix}/index.html`,
      Buffer.from(html, 'utf8'),
      'text/html; charset=utf-8',
      false,
    );

    const meta = extractQuestionMetadata(html, baseName, area, tema);
    const questaoJson = {
      slug: questaoSlug,
      ...meta,
      r2: {
        htmlUrl: htmlR2Url,
        narracao: narracaoUrls,
        ambiente: ambienteUrls,
      },
    };
    const jsonStr = JSON.stringify(questaoJson, null, 2);
    fs.writeFileSync(path.join(metaDir, 'questao.json'), jsonStr, 'utf8');
    const jsonR2Url = await uploadToR2(
      `${r2Prefix}/questao.json`,
      Buffer.from(jsonStr, 'utf8'),
      'application/json; charset=utf-8',
      false,
    );

    console.log(`   OK: ${narracaoUrls.length} narrações, ${ambienteUrls.length} ambientes/SFX, index.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);

    manifest.push({
      ...questaoJson,
      questaoJsonUrl: jsonR2Url,
    });
  }

  // Sobe manifest.json no R2 e salva cópia na Área de Trabalho
  const manifestStr = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(path.join(DESKTOP_OUT_DIR, 'manifest.json'), manifestStr, 'utf8');
  const manifestUrl = await uploadToR2(
    'animacoes-questoes/manifest.json',
    Buffer.from(manifestStr, 'utf8'),
    'application/json; charset=utf-8',
    false,
  );
  console.log(`\nConcluído! ${manifest.length} questões salvas na Área de Trabalho e enviadas ao R2.`);
  console.log(`Pasta Desktop: ${DESKTOP_OUT_DIR}`);
  console.log(`Manifest R2: ${manifestUrl}`);
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
