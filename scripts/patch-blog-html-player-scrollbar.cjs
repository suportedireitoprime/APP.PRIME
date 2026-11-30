const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.resolve(__dirname, '../src/data/blogCatalog.json');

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

const PATCH_START = '<!-- APP_PRIME_BLOG_PATCH_START -->';
const PATCH_END = '<!-- APP_PRIME_BLOG_PATCH_END -->';

const PATCH_CSS = `${PATCH_START}
<style id="app-prime-blog-patch">
  /* Oculta barra de rolagem visual e evita estouro horizontal na margem direita */
  html, body {
    max-width: 100% !important;
    overflow-x: hidden !important;
    scrollbar-width: none !important;
    -ms-overflow-style: none !important;
  }
  html::-webkit-scrollbar,
  body::-webkit-scrollbar,
  *::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
  .shell, .col, .capa, .capa-grid, .capa-txt, .player-wrap, .player {
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .shell {
    padding-left: 16px !important;
    padding-right: 16px !important;
  }

  /* Player da animação em formato deitado (16:9) antes de iniciar; em pé ao clicar em Iniciar */
  .player {
    transition: max-height 0.35s ease, aspect-ratio 0.35s ease;
  }
  .player:has(.stage-capa:not(.hide)) {
    aspect-ratio: 16 / 9 !important;
    max-height: 240px !important;
    width: 100% !important;
  }
  .player:has(.stage-capa:not(.hide)) .stage,
  .player:has(.stage-capa:not(.hide)) canvas {
    aspect-ratio: 16 / 9 !important;
    max-height: 240px !important;
    width: 100% !important;
    height: 240px !important;
    object-fit: cover !important;
  }
  .player:has(.stage-capa:not(.hide)) .stage-capa {
    padding: 14px 18px !important;
  }
</style>
${PATCH_END}`;

async function streamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function patchArticle(item) {
  const key = item.html_url.replace(`${R2_CONFIG.publicBase}/`, '');
  const getRes = await s3.send(new GetObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
  let html = await streamToString(getRes.Body);

  // Remove patch anterior se já existir
  const re = new RegExp(`${PATCH_START}[\\s\\S]*?${PATCH_END}\\s*`, 'g');
  html = html.replace(re, '');

  if (html.includes('</head>')) {
    html = html.replace('</head>', `${PATCH_CSS}\n</head>`);
  } else {
    html = `${PATCH_CSS}\n${html}`;
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: R2_CONFIG.bucket,
      Key: key,
      Body: Buffer.from(html, 'utf8'),
      ContentType: 'text/html; charset=utf-8',
      CacheControl: 'public, max-age=300',
    })
  );
  return key;
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const targets = catalog.filter((x) => x.html_url);
  console.log(`Aplicando patch em ${targets.length} artigos HTML no R2...`);

  let done = 0;
  for (let i = 0; i < targets.length; i += 8) {
    const batch = targets.slice(i, i + 8);
    await Promise.all(batch.map(patchArticle));
    done += batch.length;
    console.log(`Patched: ${done}/${targets.length}`);
  }
  console.log('Patch concluído em todos os artigos!');
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
