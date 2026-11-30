const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');

const ROOT_DRIVE_FOLDER_ID = '1NJfsnLRvXUS-CaogZ7xYtpHRgTKkNjze';
const DB_ROWS_PATH =
  'C:/Users/ext_wpereira/.gemini/antigravity/brain/dd21ad5e-0e2e-4bc6-b4ba-29d49b970504/scratch/biblioteca_estudos_rows.json';
const SQL_OUT_PATH =
  'C:/Users/ext_wpereira/.gemini/antigravity/brain/dd21ad5e-0e2e-4bc6-b4ba-29d49b970504/scratch/update_livros_r2.sql';

const R2_CONFIG = {
  endpoint: 'https://f654819db5e99f6d7f9475abf6e3f834.r2.cloudflarestorage.com',
  accessKeyId: '199f43b3ef1e89db1506e45430cb4660',
  secretAccessKey: '6ac079b15bc8f24d9bbeacdf5bbb7ad9ead1b1caa96eafe1ba1b75d15200c6bc',
  bucket: 'livros-pdf',
  publicBase: 'https://pub-9cd49875afe549788617b01e97309a55.r2.dev',
};

const s3 = new S3Client({
  region: 'auto',
  endpoint: R2_CONFIG.endpoint,
  credentials: {
    accessKeyId: R2_CONFIG.accessKeyId,
    secretAccessKey: R2_CONFIG.secretAccessKey,
  },
});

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

function norm(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .replace(/^\d+[\s.\-_–:]+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

async function listPublicDriveFolder(folderId) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${folderId}#list`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} listando pasta ${folderId}`);
  const html = await res.text();
  const items = [];
  const seen = new Set();
  const entryRe = /id="entry-([a-zA-Z0-9_-]{20,60})"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/gi;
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

async function downloadDrivePdf(fileId, retries = 3) {
  const url = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100 || buf.slice(0, 4).toString('utf8') !== '%PDF') {
        throw new Error('Arquivo baixado não é um PDF válido');
      }
      return buf;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    }
  }
}

async function mapLimit(items, limit, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);
    results.push(...(await Promise.all(batch.map(fn))));
  }
  return results;
}

// Mapa de equivalência de nomes de área (Drive -> Supabase biblioteca_estudos)
function normArea(area) {
  let a = norm(area);
  if (a === 'direito previdenciario' || a === 'direito previndenciario') return 'direito previdenciario';
  return a;
}

async function main() {
  const dbJson = JSON.parse(fs.readFileSync(DB_ROWS_PATH, 'utf8').replace(/^\uFEFF/, ''));
  const dbRows = dbJson.rows || [];
  console.log(`Registros no Supabase biblioteca_estudos: ${dbRows.length}`);

  // Índices para casamento rápido
  const byAreaAndTema = new Map();
  const byAreaAndOrdem = new Map();
  for (const r of dbRows) {
    const aKey = normArea(r.area);
    byAreaAndTema.set(`${aKey}::${norm(r.tema)}`, r);
    if (r.ordem != null) {
      byAreaAndOrdem.set(`${aKey}::${Number(r.ordem)}`, r);
    }
  }

  const areaFolders = await listPublicDriveFolder(ROOT_DRIVE_FOLDER_ID);
  console.log(`Pastas de áreas no Drive: ${areaFolders.length}`);

  const sqlUpdates = [];
  let totalPdfs = 0;
  let matchedCount = 0;
  const unmatched = [];

  for (let i = 0; i < areaFolders.length; i++) {
    const af = areaFolders[i];
    const areaSlug = slugify(af.name);
    const areaKey = normArea(af.name);
    const entries = await listPublicDriveFolder(af.id);
    const pdfs = entries.filter((e) => /\.pdf$/i.test(e.name));

    console.log(`[${i + 1}/${areaFolders.length}] ${af.name}: ${pdfs.length} PDFs`);

    await mapLimit(pdfs, 6, async (pdf) => {
      const pdfSlug = slugify(pdf.name);
      const r2Key = `biblioteca-estudos/${areaSlug}/${pdfSlug}.pdf`;
      const buf = await downloadDrivePdf(pdf.id);

      await s3.send(
        new PutObjectCommand({
          Bucket: R2_CONFIG.bucket,
          Key: r2Key,
          Body: buf,
          ContentType: 'application/pdf',
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );

      const publicUrl = `${R2_CONFIG.publicBase}/${r2Key}`;
      totalPdfs++;

      // Casar com biblioteca_estudos
      const temaNorm = norm(pdf.name);
      const ordemMatch = pdf.name.match(/^(\d+)/);
      const ordemNum = ordemMatch ? parseInt(ordemMatch[1], 10) : null;

      let dbRow = byAreaAndTema.get(`${areaKey}::${temaNorm}`);
      if (!dbRow && ordemNum !== null) {
        dbRow = byAreaAndOrdem.get(`${areaKey}::${ordemNum}`);
      }

      if (dbRow) {
        matchedCount++;
        const escUrl = publicUrl.replace(/'/g, "''");
        sqlUpdates.push(`UPDATE public.biblioteca_estudos SET download = '${escUrl}' WHERE id = ${dbRow.id};`);
      } else {
        unmatched.push({ area: af.name, file: pdf.name, url: publicUrl });
      }
    });
  }

  fs.writeFileSync(SQL_OUT_PATH, ['BEGIN;', ...sqlUpdates, 'COMMIT;'].join('\n'), 'utf8');
  console.log(`\nConcluído! PDFs enviados ao R2 (livros-pdf): ${totalPdfs}`);
  console.log(`Casados com biblioteca_estudos: ${matchedCount} | Não casados: ${unmatched.length}`);
  if (unmatched.length > 0) {
    console.log('Exemplos não casados:', unmatched.slice(0, 10));
  }
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
