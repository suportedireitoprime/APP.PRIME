const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT_DRIVE_FOLDER_ID = '13xhLMXe2PDazitgTKeZrrOpLGCBfDEjX';
const CATALOG_OUT = path.resolve(__dirname, '../src/data/blogCatalog.json');
const SEED_SQL_OUT = path.resolve(__dirname, '../supabase/migrations/20261130_seed_77_blog_artigos.sql');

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

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

function stripTags(str) {
  return decodeHtmlEntities(String(str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function classifyTema(title) {
  const s = title.toLowerCase();
  if (/maria da penha|lgpd|marco civil|\bcdc\b|\beca\b/.test(s)) {
    return 'Leis Especiais';
  }
  if (/constitui|pirâmide|piramide|competência|competencia|\bpec\b|emenda constitucional/.test(s)) {
    return 'Direito Constitucional';
  }
  if (/iniciativa|comiss|votação|votacao|sanção|sancao|veto|promulga|publicação|publicacao|medida provis|lei ordin|lei complementar|lei delegada|decreto|portaria|executivo pode criar/.test(s)) {
    return 'Processo Legislativo';
  }
  if (/artigo|caput|parágrafo|paragrafo|inciso|alínea|alinea|item|ementa|vigência|vigencia|revoga|derroga|ab-roga|como se cita|como se lê|como se le|parte final/.test(s)) {
    return 'Estrutura de Leis';
  }
  if (/interpreta|retroativ|fora do brasil|vigora/.test(s)) {
    return 'Hermenêutica';
  }
  if (/fonte|doutrina|jurisprud|costume|surgiu|mesma coisa|diferença|diferenca/.test(s)) {
    return 'Conceitos Fundamentais';
  }
  return 'Leis';
}

async function listPublicDriveFolder(folderId) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${folderId}#list`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} listando pasta ${folderId}`);
  const html = await res.text();
  const items = [];
  const seen = new Set();
  const entryRe = /id="entry-([a-zA-Z0-9_-]{20,45})"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/gi;
  let m;
  while ((m = entryRe.exec(html)) !== null) {
    const [, id, rawTitle] = m;
    const name = decodeHtmlEntities(rawTitle);
    if (!seen.has(id)) {
      seen.add(id);
      items.push({ id, name });
    }
  }
  return items;
}

async function downloadDriveBuffer(fileId, retries = 3) {
  const url = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ab = await res.arrayBuffer();
      return Buffer.from(ab);
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    }
  }
}

async function existsInR2(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function uploadToR2(key, body, contentType, force = false) {
  if (!force && (await existsInR2(key))) {
    return `${R2_CONFIG.publicBase}/${key}`;
  }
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

function getContentType(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.html' || ext === '.htm') return 'text/html; charset=utf-8';
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.json') return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

function extractArticleMetadata(htmlStr, folderName) {
  const h1Match = htmlStr.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titulo = h1Match ? stripTags(h1Match[1]) : folderName;

  const deckMatch = htmlStr.match(/<p[^>]*class=["']deck["'][^>]*>([\s\S]*?)<\/p>/i);
  let resumo = deckMatch ? stripTags(deckMatch[1]) : '';

  const tagMatch = htmlStr.match(/S[ée]rie\s+Leis\s*[·•-]\s*Artigo\s*(\d+)/i);
  const serieNum = tagMatch ? parseInt(tagMatch[1], 10) : 999;

  // Texto limpo do corpo do artigo para contagem de tempo de leitura e fallback
  const bodyMatch = htmlStr.match(/<article[\s\S]*?<\/article>/i) || htmlStr.match(/<main[\s\S]*?<\/main>/i);
  const bodyText = bodyMatch ? stripTags(bodyMatch[0]) : stripTags(htmlStr.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
  const words = bodyText.split(/\s+/).filter(Boolean).length;
  const tempoLeitura = Math.max(3, Math.min(25, Math.ceil(words / 180)));

  if (!resumo) {
    resumo = bodyText.slice(0, 220) + (bodyText.length > 220 ? '...' : '');
  }

  return { titulo, resumo, serieNum, tempoLeitura };
}

function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function processFolder(folder, index, total) {
  const slug = slugify(folder.name);
  const prefix = `blog-artigos/${slug}`;
  console.log(`[${index + 1}/${total}] ${folder.name} (${slug})`);

  const children = await listPublicDriveFolder(folder.id);
  const htmlFile = children.find((c) => /\.html?$/i.test(c.name));
  const capaFile = children.find((c) => /^capa\.(png|jpg|jpeg|webp)$/i.test(c.name));
  const animFolder = children.find((c) => c.name.toLowerCase() === 'animacao');

  if (!htmlFile) {
    throw new Error(`HTML principal não encontrado na pasta ${folder.name}`);
  }

  // 1. Baixar e subir HTML principal
  const htmlBuf = await downloadDriveBuffer(htmlFile.id);
  const htmlStr = htmlBuf.toString('utf8');
  const meta = extractArticleMetadata(htmlStr, folder.name);
  const htmlUrl = await uploadToR2(`${prefix}/index.html`, htmlBuf, 'text/html; charset=utf-8', true);

  // 2. Baixar, converter para WebP e subir capa
  let capaUrl = '';
  let capaThumbUrl = '';
  if (capaFile) {
    const capaBuf = await downloadDriveBuffer(capaFile.id);
    const capaWebp = await sharp(capaBuf).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
    const thumbWebp = await sharp(capaBuf).resize({ width: 320 }).webp({ quality: 80 }).toBuffer();
    capaUrl = await uploadToR2(`${prefix}/capa.webp`, capaWebp, 'image/webp', true);
    capaThumbUrl = await uploadToR2(`${prefix}/capa-thumb.webp`, thumbWebp, 'image/webp', true);
  }

  // 3. Baixar e subir pasta animacao/ (animacao.html + sons/*)
  let animacaoUrl = null;
  if (animFolder) {
    const animChildren = await listPublicDriveFolder(animFolder.id);
    const animHtml = animChildren.find((c) => /\.html?$/i.test(c.name));
    if (animHtml) {
      const aBuf = await downloadDriveBuffer(animHtml.id);
      animacaoUrl = await uploadToR2(`${prefix}/animacao/animacao.html`, aBuf, 'text/html; charset=utf-8', true);
    }

    const sonsFolder = animChildren.find((c) => c.name.toLowerCase() === 'sons');
    if (sonsFolder) {
      const soundFiles = await listPublicDriveFolder(sonsFolder.id);
      // Upload em lotes de 4 sons
      for (let i = 0; i < soundFiles.length; i += 4) {
        const batch = soundFiles.slice(i, i + 4);
        await Promise.all(
          batch.map(async (sf) => {
            const sKey = `${prefix}/animacao/sons/${sf.name}`;
            if (await existsInR2(sKey)) return;
            const sBuf = await downloadDriveBuffer(sf.id);
            await uploadToR2(sKey, sBuf, getContentType(sf.name), false);
          })
        );
      }
    }
  }

  const categoria = classifyTema(meta.titulo);
  // Data ordenada pela série (artigo 1 mais antigo ou mais recente)
  const baseDate = new Date('2026-11-30T12:00:00Z');
  const pubDate = new Date(baseDate.getTime() - (meta.serieNum === 999 ? index : meta.serieNum) * 3600000).toISOString();

  return {
    id: slug,
    slug,
    serieNum: meta.serieNum,
    titulo: meta.titulo,
    resumo: meta.resumo,
    conteudo_md: meta.resumo,
    imagem_url: capaUrl,
    imagem_thumb_url: capaThumbUrl || capaUrl,
    html_url: htmlUrl,
    animacao_url: animacaoUrl,
    categoria,
    autor: 'Direito Prime',
    tempo_leitura_min: meta.tempoLeitura,
    data_publicacao: pubDate,
  };
}

async function main() {
  const folders = await listPublicDriveFolder(ROOT_DRIVE_FOLDER_ID);
  console.log(`Encontradas ${folders.length} pastas no Drive.`);

  const results = [];
  for (let i = 0; i < folders.length; i++) {
    const item = await processFolder(folders[i], i, folders.length);
    results.push(item);
  }

  // Ordenar por número da série (1..77)
  results.sort((a, b) => a.serieNum - b.serieNum || a.titulo.localeCompare(b.titulo, 'pt-BR'));

  fs.writeFileSync(CATALOG_OUT, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Catálogo salvo em ${CATALOG_OUT} (${results.length} itens).`);

  // Gerar SQL para substituir blog_edicao_posts no Supabase
  const lines = [
    '-- Substituição completa do Blog pelos 77 artigos com animação narrada do Drive/R2',
    'BEGIN;',
    'DELETE FROM public.blog_edicao_posts;',
  ];

  for (const r of results) {
    lines.push(
      `INSERT INTO public.blog_edicao_posts (id, slug, titulo, resumo, conteudo_md, imagem_url, imagem_thumb_url, html_url, animacao_url, categoria, autor, tempo_leitura_min, publicado, data_publicacao) VALUES (` +
        [
          sqlEscape(r.id),
          sqlEscape(r.slug),
          sqlEscape(r.titulo),
          sqlEscape(r.resumo),
          sqlEscape(r.conteudo_md),
          sqlEscape(r.imagem_url),
          sqlEscape(r.imagem_thumb_url),
          sqlEscape(r.html_url),
          sqlEscape(r.animacao_url),
          sqlEscape(r.categoria),
          sqlEscape(r.autor),
          r.tempo_leitura_min,
          'true',
          sqlEscape(r.data_publicacao),
        ].join(', ') +
        `);`
    );
  }

  lines.push('COMMIT;');
  fs.writeFileSync(SEED_SQL_OUT, lines.join('\n'), 'utf8');
  console.log(`SQL de seed salvo em ${SEED_SQL_OUT}`);
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
