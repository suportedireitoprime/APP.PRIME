import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CuratedWork {
  searchTitle: string;
  tituloPt: string;
  tipo: 'movie' | 'tv_series' | 'documentary';
  categoria: string;
  relevancia: string;
}

const CURATED_WORKS: CuratedWork[] = [
  // Tribunal do Júri & Clássicos
  { searchTitle: '12 Angry Men', tituloPt: '12 Homens e uma Sentença', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Clássico absoluto sobre dúvida razoável, persuasão, preconceito e deliberação no Tribunal do Júri.' },
  { searchTitle: 'To Kill a Mockingbird', tituloPt: 'O Sol é para Todos', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Ética na advocacia criminal, presunção de inocência e combate ao racismo estrutural no processo.' },
  { searchTitle: 'Anatomy of a Murder', tituloPt: 'Anatomia de um Crime', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Referência em estratégia defensiva, interrogatório de testemunhas e tese de legítima defesa/inimputabilidade.' },
  { searchTitle: 'Witness for the Prosecution', tituloPt: 'Testemunha de Acusação', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Construção da prova testemunhal, contraditório e reviravoltas em plenário.' },
  { searchTitle: 'A Few Good Men', tituloPt: 'Questão de Honra', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Direito Penal Militar, obediência hierárquica e técnica de cross-examination.' },
  { searchTitle: 'Primal Fear', tituloPt: 'As Duas Faces de um Crime', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Defesa criminal, perícia psiquiátrica e limites éticos da relação advogado-cliente.' },
  { searchTitle: 'The Trial of the Chicago 7', tituloPt: 'Os 7 de Chicago', tipo: 'movie', categoria: 'Tribunal do Júri', relevancia: 'Direito de manifestação, parcialidade judicial, desacato e garantias processuais.' },
  { searchTitle: 'Philadelphia', tituloPt: 'Filadélfia', tipo: 'movie', categoria: 'Direitos Humanos & Constitucional', relevancia: 'Direito do Trabalho, discriminação, dignidade da pessoa humana e tutela judicial.' },

  // Direito Penal & Investigação
  { searchTitle: 'Just Mercy', tituloPt: 'Luta por Justiça', tipo: 'movie', categoria: 'Direito Penal & Investigação', relevancia: 'Execução penal, revisão criminal, erro judiciário e defesa dos direitos fundamentais.' },
  { searchTitle: 'Spotlight', tituloPt: 'Spotlight: Segredos Revelados', tipo: 'movie', categoria: 'Direito Penal & Investigação', relevancia: 'Investigação de crimes sistemáticos, sigilo documental e responsabilidade institucional.' },
  { searchTitle: 'The Lincoln Lawyer', tituloPt: 'O Poder e a Lei', tipo: 'movie', categoria: 'Direito Penal & Investigação', relevancia: 'Sigilo profissional do advogado (Art. 7º EOAB) e conflito de interesses na defesa penal.' },
  { searchTitle: 'Carandiru', tituloPt: 'Carandiru', tipo: 'movie', categoria: 'Direito Penal & Investigação', relevancia: 'Sistema prisional brasileiro, Lei de Execução Penal e direitos dos custodiados.' },
  { searchTitle: 'Elite Squad', tituloPt: 'Tropa de Elite', tipo: 'movie', categoria: 'Direito Penal & Investigação', relevancia: 'Segurança pública, uso progressivo da força, prova ilícita e atuação policial.' },
  { searchTitle: 'Judgment at Nuremberg', tituloPt: 'Julgamento em Nuremberg', tipo: 'movie', categoria: 'Direitos Humanos & Constitucional', relevancia: 'Direito Internacional Penal, crimes contra a humanidade e positivismo vs. jusnaturalismo.' },

  // Corporativo, Civil & Ambiental
  { searchTitle: 'Erin Brockovich', tituloPt: 'Erin Brockovich: Uma Mulher de Talento', tipo: 'movie', categoria: 'Corporativo & Ética', relevancia: 'Responsabilidade civil ambiental, dano moral coletivo e prova pericial.' },
  { searchTitle: 'Dark Waters', tituloPt: 'O Preço da Verdade', tipo: 'movie', categoria: 'Corporativo & Ética', relevancia: 'Direito Ambiental, litígio estratégico contra grandes corporações e dever de reparação.' },
  { searchTitle: 'Michael Clayton', tituloPt: 'Conduta de Risco', tipo: 'movie', categoria: 'Corporativo & Ética', relevancia: 'Ética na advocacia empresarial, compliance corporativo e responsabilidade civil.' },
  { searchTitle: 'The Firm', tituloPt: 'A Firma', tipo: 'movie', categoria: 'Corporativo & Ética', relevancia: 'Lavagem de dinheiro, sigilo profissional e ética na advocacia societária.' },
  { searchTitle: 'The Social Network', tituloPt: 'A Rede Social', tipo: 'movie', categoria: 'Corporativo & Ética', relevancia: 'Propriedade intelectual, contratos societários, acordo judicial e mediação.' },

  // Séries Jurídicas
  { searchTitle: 'Better Call Saul', tituloPt: 'Better Call Saul', tipo: 'tv_series', categoria: 'Direito Penal & Investigação', relevancia: 'Ética profissional, advocacia criminal, estratégias processuais e Direito Civil/Bancário.' },
  { searchTitle: 'Suits', tituloPt: 'Suits: Homens de Terno', tipo: 'tv_series', categoria: 'Corporativo & Ética', relevancia: 'Direito Empresarial, fusões e aquisições (M&A), negociação de acordos e exercício ilegal.' },
  { searchTitle: 'How to Get Away with Murder', tituloPt: 'Como Defender um Assassino', tipo: 'tv_series', categoria: 'Tribunal do Júri', relevancia: 'Processo Penal, teoria da prova, nulidades e prática forense universitária.' },
  { searchTitle: 'The People v. O.J. Simpson: American Crime Story', tituloPt: 'O Povo contra O.J. Simpson', tipo: 'tv_series', categoria: 'Tribunal do Júri', relevancia: 'Estudo de caso real sobre cadeia de custódia, seleção de jurados e influência midiática.' },
  { searchTitle: 'When They See Us', tituloPt: 'Olhos que Condenam', tipo: 'tv_series', categoria: 'Direitos Humanos & Constitucional', relevancia: 'Interrogatório coercitivo, confissão viciada, erro judicial e direitos da juventude.' },
  { searchTitle: 'The Good Wife', tituloPt: 'The Good Wife', tipo: 'tv_series', categoria: 'Tribunal do Júri', relevancia: 'Contencioso cível e criminal, ética na advocacia e Direito Digital.' },
  { searchTitle: 'Law & Order', tituloPt: 'Lei e Ordem', tipo: 'tv_series', categoria: 'Direito Penal & Investigação', relevancia: 'Da investigação policial ao julgamento pelo Ministério Público e Tribunal.' },
  { searchTitle: 'Justiça', tituloPt: 'Justiça (Série Brasileira)', tipo: 'tv_series', categoria: 'Direito Penal & Investigação', relevancia: 'Sistema penal brasileiro, cumprimento de pena, ressocialização e justiça restaurativa.' },
  { searchTitle: 'The Mechanism', tituloPt: 'O Mecanismo', tipo: 'tv_series', categoria: 'Direito Penal & Investigação', relevancia: 'Colaboração premiada, combate à corrupção e investigação financeira.' },

  // Documentários Jurídicos
  { searchTitle: 'Making a Murderer', tituloPt: 'Making a Murderer', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Documentário sobre falhas periciais, cadeia de custódia e sistema penal acusatório.' },
  { searchTitle: 'The Staircase', tituloPt: 'A Escada', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Acompanhamento real da estratégia de defesa e perícia criminal em caso de homicídio.' },
  { searchTitle: '13th', tituloPt: 'A 13ª Emenda', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'História constitucional, encarceramento em massa e políticas criminais.' },
  { searchTitle: 'The Innocence Files', tituloPt: 'Os Arquivos da Inocência', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Innocence Project: erros periciais, reconhecimento falho de suspeitos e revisão criminal.' },
  { searchTitle: 'Icarus', tituloPt: 'Ícaro', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Direito Desportivo internacional, fraude institucional e proteção a denunciantes.' },
  { searchTitle: 'O Caso Evandro', tituloPt: 'O Caso Evandro', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Caso real brasileiro sobre tortura, nulidade de confissões e garantias constitucionais.' },
  { searchTitle: 'Hot Coffee', tituloPt: 'Hot Coffee', tipo: 'documentary', categoria: 'Documentários Jurídicos', relevancia: 'Responsabilidade civil, danos punitivos (punitive damages) e acesso à Justiça.' },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('WATCHMODE_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'WATCHMODE_API_KEY não configurada nos secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const sb = createClient(supabaseUrl, serviceRoleKey);

    let body: { offset?: number; limit?: number; force?: boolean } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const offset = Math.max(0, Number(body.offset || 0));
    const limit = Math.min(40, Math.max(1, Number(body.limit || 20)));
    const force = Boolean(body.force);

    const { data: existingRows } = await sb
      .from('tematica_juridica_acervo')
      .select('watchmode_id, titulo, titulo_original');

    const existingTitles = new Set(
      (existingRows || []).flatMap((r: any) => [
        String(r.titulo || '').toLowerCase(),
        String(r.titulo_original || '').toLowerCase(),
      ])
    );

    const slice = CURATED_WORKS.slice(offset, offset + limit);
    const synced: string[] = [];
    const skipped: string[] = [];
    const failed: { title: string; reason: string }[] = [];

    for (const work of slice) {
      if (
        !force &&
        (existingTitles.has(work.tituloPt.toLowerCase()) ||
          existingTitles.has(work.searchTitle.toLowerCase()))
      ) {
        skipped.push(work.tituloPt);
        continue;
      }

      try {
        const searchUrl = `https://api.watchmode.com/v1/search/?apiKey=${encodeURIComponent(
          apiKey
        )}&search_field=name&search_value=${encodeURIComponent(work.searchTitle)}`;
        const searchRes = await fetch(searchUrl);
        if (!searchRes.ok) {
          failed.push({ title: work.tituloPt, reason: `search HTTP ${searchRes.status}` });
          continue;
        }
        const searchJson = await searchRes.json();
        const candidates: any[] = searchJson?.title_results || [];
        if (candidates.length === 0) {
          failed.push({ title: work.tituloPt, reason: 'no watchmode match' });
          continue;
        }

        const expectedWmType = work.tipo === 'tv_series' ? 'tv_series' : 'movie';
        const match =
          candidates.find((c) => c.type === expectedWmType) ||
          candidates.find((c) => work.tipo === 'documentary' && c.type === 'tv_miniseries') ||
          candidates[0];

        const detailsUrl = `https://api.watchmode.com/v1/title/${match.id}/details/?apiKey=${encodeURIComponent(
          apiKey
        )}&append_to_response=sources&regions=BR`;
        const detailsRes = await fetch(detailsUrl);
        if (!detailsRes.ok) {
          failed.push({ title: work.tituloPt, reason: `details HTTP ${detailsRes.status}` });
          continue;
        }
        const d = await detailsRes.json();

        const rawSources: any[] = Array.isArray(d.sources) ? d.sources : [];
        const seenSources = new Set<string>();
        const sourcesBr = rawSources
          .filter((s) => !s.region || s.region === 'BR')
          .filter((s) => {
            const k = `${s.source_id}-${s.type}`;
            if (seenSources.has(k)) return false;
            seenSources.add(k);
            return true;
          })
          .map((s) => ({
            source_id: s.source_id,
            name: s.name,
            type: s.type,
            web_url: s.web_url || null,
            ios_url: s.ios_url || null,
            android_url: s.android_url || null,
            format: s.format || null,
            price: s.price ?? null,
          }));

        const payload = {
          watchmode_id: Number(d.id || match.id),
          imdb_id: d.imdb_id || null,
          tmdb_id: d.tmdb_id ? Number(d.tmdb_id) : null,
          titulo: work.tituloPt,
          titulo_original: d.original_title || d.title || work.searchTitle,
          tipo: work.tipo,
          categoria_juridica: work.categoria,
          sinopse: d.plot_overview || null,
          relevancia_juridica: work.relevancia,
          ano: d.year ? Number(d.year) : null,
          duracao_min: d.runtime_minutes ? Number(d.runtime_minutes) : null,
          nota_critica: d.user_rating ? Number(d.user_rating) : null,
          poster_url: d.poster || null,
          backdrop_url: d.backdrop || null,
          trailer_url: d.trailer || null,
          generos: Array.isArray(d.genre_names) ? d.genre_names : [],
          sources_br: sourcesBr,
          updated_at: new Date().toISOString(),
        };

        const { error: upsertErr } = await sb
          .from('tematica_juridica_acervo')
          .upsert(payload, { onConflict: 'watchmode_id' });

        if (upsertErr) {
          failed.push({ title: work.tituloPt, reason: upsertErr.message });
        } else {
          synced.push(work.tituloPt);
        }
      } catch (err: any) {
        failed.push({ title: work.tituloPt, reason: String(err?.message || err) });
      }
    }

    return new Response(
      JSON.stringify({
        totalCatalog: CURATED_WORKS.length,
        processed: slice.length,
        syncedCount: synced.length,
        skippedCount: skipped.length,
        failedCount: failed.length,
        synced,
        skipped,
        failed,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: String(err?.message || err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
