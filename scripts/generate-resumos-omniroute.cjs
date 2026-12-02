#!/usr/bin/env node
/**
 * Robo de Terminal OmniRoute para Geracao de Resumos Juridicos
 *
 * Gera em segundo plano:
 *   1. `conceitos` para resumos sem `markdown` base (ou todos com --conceitos-all / --fill-extras)
 *   2. `cornell` em `resumo_metodologias`
 *   3. `feynman` em `resumo_metodologias`
 *
 * Uso:
 *   npm run resumos:omniroute -- --dry-run
 *   npm run resumos:omniroute -- --metodo=cornell --limit=3
 *   npm run resumos:omniroute -- --concurrency=3
 */

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const ROOT_DIR = path.resolve(__dirname, '..');
const LOG_FILE = path.join(__dirname, 'generate-resumos.log');

function loadEnvFile() {
  for (const name of ['.env.local', '.env']) {
    const p = path.join(ROOT_DIR, name);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadEnvFile();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const OMNIROUTE_URL = (process.env.OMNIROUTE_URL || 'http://147.224.236.150:20128/v1').trim().replace(/\/+$/, '');
const OMNIROUTE_API_KEY = (process.env.OMNIROUTE_API_KEY || '').trim();
const MODEL = process.env.OMNIROUTE_MODEL || 'antigravity/gemini-3.8-flash-low';

const args = process.argv.slice(2);
const getArg = (prefix) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
};

const METODO_ARG = getArg('--metodo=') || 'all';
const CONCURRENCY = Math.max(1, parseInt(getArg('--concurrency=') || '3', 10) || 3);
const LIMIT = getArg('--limit=') ? parseInt(getArg('--limit='), 10) : null;
const AREA_FILTER = getArg('--area=');
const DRY_RUN = args.includes('--dry-run');
const FORCE = args.includes('--force');
const CONCEITOS_ALL = args.includes('--conceitos-all');
const FILL_EXTRAS = args.includes('--fill-extras');

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY nao configurados no .env');
  process.exit(1);
}
if (!OMNIROUTE_API_KEY && !DRY_RUN) {
  console.error('❌ OMNIROUTE_API_KEY nao configurada no .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PROMPTS = {
  conceitos: `Você é um jurista e professor titular de Direito brasileiro, com didática direta e envolvente. Com base no Tema, Subtema e no TEXTO BÁSICO fornecidos, produza um RESUMO JURÍDICO APROFUNDADO.
REGRAS CRÍTICAS:
- NUNCA inicie com saudações ("Olá", "Bem-vindo", etc.). Vá direto ao conteúdo.
- NUNCA deixe letras isoladas como "a" soltas em parágrafos. Revise a formatação final para garantir que o texto não tenha parágrafos truncados ou bugs de formatação.

ESTRUTURA OBRIGATÓRIA DO CAMPO "markdown":
1. # [Título Principal do Tema / Estudo Aprofundado]
2. Introdução e Contextualização: Origem histórica, fundamentação e por que isso importa na prática.
3. Desenvolvimento Analítico: Desmembre BEM o texto. Sempre que apresentar um conceito-chave, inclua IMEDIATAMENTE APÓS ELE um exemplo rápido de 1 a 2 linhas, integrado fluidamente no próprio texto, para tangibilizar a ideia na hora. Use listas, itálico e negrito para ficar leve e fácil de ler.
4. Alertas e Destaques Didáticos: Use blocos de citação para pegadinhas ou notas (> [!IMPORTANT], > [!NOTE], > [!WARNING]).
5. Jurisprudência Consolidada.
6. Quadro-Resumo Comparativo (tabela em markdown).
7. ## Em português claro: No final, adicione obrigatoriamente essa seção com 2 ou 3 linhas resumindo a ideia central da matéria de forma ultra direta e simples para o leigo.

CAMPOS ADICIONAIS:
- "exemplos": 3 a 5 casos práticos longos e estruturados. Formate como uma lista limpa (ex: '1. **Título do Exemplo:** Explicação...'). NUNCA quebre a formatação do negrito.
- "termos": Glossário com 5 a 10 termos técnicos. Formate como uma lista limpa. NUNCA inicie uma linha com '**' perdido.

Responda APENAS com JSON válido, sem blocos de código markdown ao redor (\`\`\`json), no formato EXATO:
{
  "markdown": "# ...\\n\\n...",
  "exemplos": "### Casos Práticos e Aplicação Forense\\n\\n...",
  "termos": "### Glossário de Termos Técnicos\\n\\n..."
}
Português do Brasil, rigor técnico mas escrita acessível, fluida e didática magistral.`,

  cornell: `Você é um professor de Direito brasileiro. Produza um estudo no MÉTODO CORNELL sobre o conteúdo enviado.
Responda APENAS com JSON válido, sem markdown, no formato:
{
  "palavras_chave": ["termo 1", "termo 2", ...],
  "perguntas": [{"pergunta": "...", "resposta": "..."}],
  "anotacoes": [{"topico": "...", "conteudo": "..."}],
  "resumo_geral": "..."
}
Use de 5 a 8 palavras-chave, 4 a 6 perguntas de revisão com respostas curtas, 4 a 7 anotações objetivas e um resumo-síntese de 3 a 5 frases. Português do Brasil, linguagem clara e técnica, cite artigos no formato canônico.`,

  feynman: `Você é um professor de Direito brasileiro. Produza um estudo no MÉTODO FEYNMAN sobre o conteúdo enviado.
Responda APENAS com JSON válido, sem markdown, no formato:
{
  "conceito": "...",
  "explicacao_simples": "...",
  "lacunas": [{"ponto": "...", "explicacao": "..."}],
  "analogias": [{"analogia": "...", "relacao": "..."}],
  "revisao_final": "..."
}
A explicação simples deve ser como se fosse para alguém leigo. Use de 3 a 5 lacunas (pontos que costumam gerar confusão) e 2 a 4 analogias do cotidiano. Português do Brasil.`,
};

function appendLog(msg) {
  const clean = String(msg).replace(/\x1b\[[0-9;]*m/g, '');
  try {
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${clean}\n`);
  } catch {}
}

function log(msg) {
  console.log(msg);
  appendLog(msg);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--:--';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

function parseJsonLoose(raw) {
  const cleaned = String(raw || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

async function fetchAllPaginated(table, columns, applyFilter) {
  const rows = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    let q = supabase.from(table).select(columns).range(from, from + pageSize - 1);
    if (applyFilter) q = applyFilter(q);
    const { data, error } = await q;
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

function buildMaterial(resumo, metodo) {
  if (metodo === 'conceitos') {
    return [
      `Área: ${resumo.area}`,
      `Tema: ${resumo.tema}`,
      resumo.subtema ? `Subtema: ${resumo.subtema}` : '',
      '',
      resumo.markdown ? `TEXTO BÁSICO (Use como base para expandir e aprofundar):\n${resumo.markdown}` : '',
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 24000);
  }
  return [
    `Área: ${resumo.area}`,
    `Tema: ${resumo.tema}`,
    resumo.subtema ? `Subtema: ${resumo.subtema}` : '',
    '',
    resumo.markdown || '',
    resumo.exemplos ? `\n\nExemplos:\n${resumo.exemplos}` : '',
    resumo.termos ? `\n\nTermos:\n${resumo.termos}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 24000);
}

async function callOmniRoute(systemPrompt, userPrompt) {
  const endpoint = OMNIROUTE_URL.endsWith('/chat/completions')
    ? OMNIROUTE_URL
    : `${OMNIROUTE_URL}/chat/completions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OMNIROUTE_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.5,
      max_tokens: 8192,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(90000),
  });

  const bodyText = await response.text();
  if (!response.ok) {
    const err = new Error(`OmniRoute HTTP ${response.status}: ${bodyText.slice(0, 200)}`);
    err.status = response.status;
    throw err;
  }

  const json = JSON.parse(bodyText);
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error('OmniRoute retornou resposta vazia');
  return content;
}

async function processTask(task) {
  const { resumo, metodo } = task;
  const material = buildMaterial(resumo, metodo);
  const systemPrompt = PROMPTS[metodo];

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const raw = await callOmniRoute(systemPrompt, material);
      const conteudo = parseJsonLoose(raw);
      if (!conteudo || typeof conteudo !== 'object') {
        throw new Error('JSON invalido retornado pela IA');
      }

      const nowIso = new Date().toISOString();
      const { error: errMet } = await supabase
        .from('resumo_metodologias')
        .upsert(
          { resumo_id: resumo.id, metodo, conteudo, updated_at: nowIso },
          { onConflict: 'resumo_id,metodo' },
        );
      if (errMet) throw errMet;

      if (metodo === 'conceitos' && conteudo.markdown) {
        const { error: errRes } = await supabase
          .from('resumos_juridicos')
          .update({
            markdown: conteudo.markdown,
            exemplos: conteudo.exemplos || resumo.exemplos || null,
            termos: conteudo.termos || resumo.termos || null,
            updated_at: nowIso,
          })
          .eq('id', resumo.id);
        if (errRes) throw errRes;
      }

      return { ok: true };
    } catch (err) {
      lastErr = err;
      const backoffMs = err?.status === 429 ? 5000 * attempt : 1500 * attempt;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }
  }
  return { ok: false, error: lastErr?.message || String(lastErr) };
}

async function main() {
  try {
    fs.writeFileSync(LOG_FILE, `=== INICIO ROBO RESUMOS OMNIROUTE (${new Date().toISOString()}) ===\n`);
  } catch {}

  log(`Modelo: ${MODEL} | Concorrencia: ${CONCURRENCY} | Metodo: ${METODO_ARG}${DRY_RUN ? ' | DRY-RUN' : ''}`);
  log('Carregando resumos_juridicos e resumo_metodologias...');

  const resumos = await fetchAllPaginated(
    'resumos_juridicos',
    'id, area, tema, subtema, markdown, exemplos, termos',
    (q) => (AREA_FILTER ? q.eq('area', AREA_FILTER) : q).order('area').order('tema'),
  );

  const existentesRows = await fetchAllPaginated('resumo_metodologias', 'resumo_id, metodo');
  const existingSet = new Set(existentesRows.map((r) => `${r.resumo_id}:${r.metodo}`));

  const metodosSelecionados =
    METODO_ARG === 'all' ? ['conceitos', 'cornell', 'feynman'] : [METODO_ARG];

  const queue = [];
  for (const metodo of metodosSelecionados) {
    if (!PROMPTS[metodo]) {
      console.error(`❌ Metodo invalido: ${metodo}`);
      process.exit(1);
    }
    for (const resumo of resumos) {
      const hasMet = existingSet.has(`${resumo.id}:${metodo}`);
      const hasMd = Boolean(resumo.markdown && resumo.markdown.trim());
      const hasExtras = Boolean(resumo.exemplos?.trim() && resumo.termos?.trim());

      if (metodo === 'conceitos') {
        if (!FORCE) {
          if (CONCEITOS_ALL && hasMet) continue;
          if (!CONCEITOS_ALL && !FILL_EXTRAS && hasMd) continue;
          if (FILL_EXTRAS && hasMd && hasExtras) continue;
        }
      } else {
        if (!FORCE && hasMet) continue;
      }

      queue.push({ resumo, metodo });
    }
  }

  const finalQueue = LIMIT ? queue.slice(0, LIMIT) : queue;
  const countsByMethod = finalQueue.reduce((acc, item) => {
    acc[item.metodo] = (acc[item.metodo] || 0) + 1;
    return acc;
  }, {});

  log(`Resumos base carregados: ${resumos.length}`);
  log(`Fila total a processar: ${finalQueue.length} (${JSON.stringify(countsByMethod)})`);

  // Estimativa inicial (media de 4s/req dividida pela concorrencia)
  const estSeconds = (finalQueue.length * 4) / CONCURRENCY;
  log(`Estimativa inicial (~4s/item @ ${CONCURRENCY}x): ${formatDuration(estSeconds)}`);

  if (DRY_RUN || finalQueue.length === 0) {
    log(DRY_RUN ? 'Modo --dry-run finalizado.' : 'Nada pendente para processar.');
    return;
  }

  let cursor = 0;
  let done = 0;
  let okCount = 0;
  let errCount = 0;
  const startTime = Date.now();
  const recentDurations = [];

  const printProgress = (lastLabel, isError = false) => {
    const pct = ((done / finalQueue.length) * 100).toFixed(2);
    const elapsedSec = Math.max(1, (Date.now() - startTime) / 1000);
    const itemsPerMin = (done / elapsedSec) * 60;
    const remaining = finalQueue.length - done;
    const avgSecPerItem =
      recentDurations.length > 0
        ? recentDurations.reduce((a, b) => a + b, 0) / recentDurations.length / CONCURRENCY
        : elapsedSec / Math.max(1, done);
    const etaSec = remaining * avgSecPerItem;
    const line = `[${done}/${finalQueue.length} | ${pct}%] ok=${okCount} err=${errCount} | ${itemsPerMin.toFixed(1)}/min | ETA: ${formatDuration(etaSec)} | ${lastLabel}`;
    if (isError || done % 10 === 0 || done === finalQueue.length) {
      log(line);
    } else {
      appendLog(line);
    }
  };

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= finalQueue.length) break;
      const task = finalQueue[idx];
      const t0 = Date.now();
      const res = await processTask(task);
      const dt = (Date.now() - t0) / 1000;
      recentDurations.push(dt);
      if (recentDurations.length > 50) recentDurations.shift();

      done++;
      if (res.ok) {
        okCount++;
        printProgress(`${task.metodo} | ${task.resumo.area} > ${task.resumo.tema}`);
      } else {
        errCount++;
        printProgress(`ERRO ${task.metodo} | ${task.resumo.tema}: ${res.error}`, true);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const totalTime = (Date.now() - startTime) / 1000;
  log(`=== CONCLUIDO em ${formatDuration(totalTime)} | Sucesso: ${okCount} | Erros: ${errCount} ===`);
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  appendLog(`ERRO FATAL: ${err?.stack || err}`);
  process.exit(1);
});
