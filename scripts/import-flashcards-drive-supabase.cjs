const fs = require('fs');
const path = require('path');

const ROOT_DRIVE_FOLDER_ID = '1AXjIhCySSO2o7EJWN_AJxVmCI0drIUGe';
const BACKUP_JSON_OUT = path.resolve(
  'C:/Users/ext_wpereira/.gemini/antigravity/brain/dd21ad5e-0e2e-4bc6-b4ba-29d49b970504/scratch/flashcards_drive_backup.json'
);
const SEED_SQL_OUT = path.resolve(__dirname, '../supabase/migrations/20261130_seed_flashcards_drive.sql');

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

async function exportSheetCsv(sheetId, retries = 3) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
        return null; // Não é planilha exportável
      }
      return text;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  return null;
}

/** Parser RFC 4180 completo para CSV com aspas e quebras de linha internas */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function cleanLabel(name) {
  return String(name || '')
    .replace(/^Flashcards\s*[—–-]\s*/i, '')
    .replace(/^\d+[\s.\-_–:]+\s*/, '')
    .trim();
}

function sqlEsc(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function mapLimit(items, limit, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);
    const res = await Promise.all(batch.map(fn));
    results.push(...res);
  }
  return results;
}

function parseCardsFromCsv(csvText, areaName, temaName, sheetName) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idxPergunta = headers.findIndex((h) => h.includes('pergunta'));
  const idxResposta = headers.findIndex((h) => h.includes('resposta'));
  if (idxPergunta === -1 || idxResposta === -1) return [];

  const subtema = cleanLabel(sheetName);
  const out = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const pergunta = (cols[idxPergunta] || '').trim();
    const resposta = (cols[idxResposta] || '').trim();
    if (!pergunta || !resposta) continue;
    out.push({
      area: areaName,
      tema: temaName || subtema || areaName,
      subtema: subtema || null,
      pergunta,
      resposta,
    });
  }
  return out;
}

async function collectCardsFromFolder(areaName, temaName, folderId, allCards) {
  const entries = await listPublicDriveFolder(folderId);
  await mapLimit(entries, 8, async (entry) => {
    const looksLikeSheet = /^Flashcards/i.test(entry.name) || entry.id.length >= 40;
    if (looksLikeSheet) {
      const csvText = await exportSheetCsv(entry.id);
      if (csvText) {
        allCards.push(...parseCardsFromCsv(csvText, areaName, temaName, entry.name));
        return;
      }
    }

    const subEntries = await listPublicDriveFolder(entry.id);
    if (subEntries.length > 0) {
      const nextTema = temaName || cleanLabel(entry.name);
      await mapLimit(subEntries, 8, async (sub) => {
        if (/^Flashcards/i.test(sub.name) || sub.id.length >= 40) {
          const csvText = await exportSheetCsv(sub.id);
          if (csvText) {
            allCards.push(...parseCardsFromCsv(csvText, areaName, nextTema, sub.name));
            return;
          }
        }
        await collectCardsFromFolder(areaName, nextTema, sub.id, allCards);
      });
    }
  });
}

async function main() {
  const rootEntries = await listPublicDriveFolder(ROOT_DRIVE_FOLDER_ID);
  const areaFolders = rootEntries.filter(
    (e) => !/controle/i.test(e.name) && e.id.length < 40
  );

  console.log(`Encontradas ${areaFolders.length} pastas de áreas no Drive.`);
  const allCards = [];

  for (let i = 0; i < areaFolders.length; i++) {
    const af = areaFolders[i];
    const before = allCards.length;
    await collectCardsFromFolder(af.name, '', af.id, allCards);
    console.log(`[${i + 1}/${areaFolders.length}] ${af.name}: +${allCards.length - before} cards (total: ${allCards.length})`);
  }

  fs.mkdirSync(path.dirname(BACKUP_JSON_OUT), { recursive: true });
  fs.writeFileSync(BACKUP_JSON_OUT, JSON.stringify(allCards, null, 2), 'utf8');
  console.log(`Backup salvo em ${BACKUP_JSON_OUT} (${allCards.length} cards).`);

  // Contagem por área
  const areaCounts = new Map();
  for (const c of allCards) {
    areaCounts.set(c.area, (areaCounts.get(c.area) || 0) + 1);
  }

  const sql = [
    '-- Substituição completa dos Flashcards pelos novos do Drive (apenas Pergunta e Resposta)',
    'BEGIN;',
    'DELETE FROM public.flashcards_deck_itens;',
    'DELETE FROM public.flashcards_progresso;',
    'DELETE FROM public.flashcards_cards;',
    'DELETE FROM public.flashcards_areas;',
  ];

  for (const [area, total] of areaCounts.entries()) {
    sql.push(
      `INSERT INTO public.flashcards_areas (area, total_cards) VALUES (${sqlEsc(area)}, ${total});`
    );
  }

  // Inserções em lotes de 500 linhas para performance no PostgreSQL
  const BATCH = 500;
  for (let i = 0; i < allCards.length; i += BATCH) {
    const chunk = allCards.slice(i, i + BATCH);
    const values = chunk
      .map(
        (c) =>
          `(${sqlEsc(c.area)}, ${sqlEsc(c.tema)}, ${sqlEsc(c.subtema)}, ${sqlEsc(c.pergunta)}, ${sqlEsc(c.resposta)}, 'drive_2026_11')`
      )
      .join(',\n');
    sql.push(
      `INSERT INTO public.flashcards_cards (area, tema, subtema, pergunta, resposta, origem) VALUES\n${values};`
    );
  }

  sql.push('COMMIT;');
  fs.writeFileSync(SEED_SQL_OUT, sql.join('\n'), 'utf8');
  console.log(`SQL gerado em ${SEED_SQL_OUT} (${Math.round(fs.statSync(SEED_SQL_OUT).size / 1024)} KB).`);
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
