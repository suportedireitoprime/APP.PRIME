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
  sinopsePt: string;
}

const GENRE_PT: Record<string, string> = {
  Drama: 'Drama',
  Documentary: 'Documentário',
  Horror: 'Terror',
  Mystery: 'Mistério',
  Thriller: 'Suspense',
  Crime: 'Crime',
  History: 'História',
  Action: 'Ação',
  Comedy: 'Comédia',
  Biography: 'Biografia',
  War: 'Guerra',
};

const CURATED_WORKS: CuratedWork[] = [
  {
    searchTitle: '12 Angry Men',
    tituloPt: '12 Homens e uma Sentença',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Clássico absoluto sobre dúvida razoável, persuasão, preconceito e deliberação no Tribunal do Júri.',
    sinopsePt: 'Após o encerramento de um julgamento por homicídio, doze jurados se reúnem em uma sala fechada para decidir o destino de um jovem acusado. O que parecia uma condenação unânime transforma-se em um intenso debate quando um único jurado levanta dúvidas razoáveis sobre as provas apresentadas.',
  },
  {
    searchTitle: 'To Kill a Mockingbird',
    tituloPt: 'O Sol é para Todos',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Ética na advocacia criminal, presunção de inocência e combate ao racismo estrutural no processo.',
    sinopsePt: 'No sul dos Estados Unidos durante a Grande Depressão, o advogado Atticus Finch assume a defesa de um homem negro acusado injustamente de estuprar uma mulher branca, enfrentando o preconceito da comunidade local enquanto ensina valores de justiça aos seus filhos.',
  },
  {
    searchTitle: 'Anatomy of a Murder',
    tituloPt: 'Anatomia de um Crime',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Referência em estratégia defensiva, interrogatório de testemunhas e tese de legítima defesa/inimputabilidade.',
    sinopsePt: 'Um advogado do interior aceita defender um tenente do exército que confessou ter matado o homem que teria agredido sua esposa. Em um julgamento tenso e realista, defesa e acusação disputam cada detalhe técnico da prova e do estado mental do réu.',
  },
  {
    searchTitle: 'Witness for the Prosecution',
    tituloPt: 'Testemunha de Acusação',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Construção da prova testemunhal, contraditório e reviravoltas em plenário.',
    sinopsePt: 'Um renomado advogado criminalista inglês, mesmo debilitado por problemas de saúde, aceita defender um homem acusado de assassinar uma viúva milionária. O caso toma rumos inesperados quando a esposa do réu decide depor contra ele no tribunal.',
  },
  {
    searchTitle: 'A Few Good Men',
    tituloPt: 'Questão de Honra',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Direito Penal Militar, obediência hierárquica e técnica de cross-examination.',
    sinopsePt: 'Dois fuzileiros navais são acusados de assassinar um colega na base de Guantánamo. Um jovem advogado da Marinha é designado para defendê-los e descobre uma possível conspiração envolvendo ordens ilegais de oficiais superiores.',
  },
  {
    searchTitle: 'Primal Fear',
    tituloPt: 'As Duas Faces de um Crime',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Defesa criminal, perícia psiquiátrica e limites éticos da relação advogado-cliente.',
    sinopsePt: 'Um ambicioso advogado de defesa assume gratuitamente o caso de um jovem coroinha acusado de assassinar brutalmente o arcebispo de Chicago. Durante a investigação, exames psiquiátricos revelam um transtorno que pode mudar completamente a tese defensiva.',
  },
  {
    searchTitle: 'The Trial of the Chicago 7',
    tituloPt: 'Os 7 de Chicago',
    tipo: 'movie',
    categoria: 'Tribunal do Júri',
    relevancia: 'Direito de manifestação, parcialidade judicial, desacato e garantias processuais.',
    sinopsePt: 'Baseado em fatos reais, o filme retrata o julgamento de sete ativistas acusados de conspiração e incitação a protestos violentos durante a Convenção Nacional Democrata de 1968, em meio a constantes embates com um juiz parcial.',
  },
  {
    searchTitle: 'Philadelphia',
    tituloPt: 'Filadélfia',
    tipo: 'movie',
    categoria: 'Direitos Humanos & Constitucional',
    relevancia: 'Direito do Trabalho, discriminação, dignidade da pessoa humana e tutela judicial.',
    sinopsePt: 'Um advogado promissor é demitido de um grande escritório após seus sócios descobrirem que ele é portador do vírus HIV. Determinado a buscar reparação, ele contrata um advogado resistente para processar a firma por discriminação.',
  },
  {
    searchTitle: 'Just Mercy',
    tituloPt: 'Luta por Justiça',
    tipo: 'movie',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Execução penal, revisão criminal, erro judiciário e defesa dos direitos fundamentais.',
    sinopsePt: 'Recém-formado em Harvard, o advogado Bryan Stevenson muda-se para o Alabama para defender condenados sem recursos financeiros, dedicando-se ao caso de Walter McMillian, sentenciado à morte com base em provas frágeis e depoimentos forjados.',
  },
  {
    searchTitle: 'Spotlight',
    tituloPt: 'Spotlight: Segredos Revelados',
    tipo: 'movie',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Investigação de crimes sistemáticos, sigilo documental e responsabilidade institucional.',
    sinopsePt: 'A equipe de jornalismo investigativo do The Boston Globe investiga denúncias de abusos sexuais cometidos por padres e sistematicamente acobertados pela Arquidiocese de Boston, expondo documentos judiciais mantidos sob sigilo.',
  },
  {
    searchTitle: 'The Lincoln Lawyer',
    tituloPt: 'O Poder e a Lei',
    tipo: 'movie',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Sigilo profissional do advogado (Art. 7º EOAB) e conflito de interesses na defesa penal.',
    sinopsePt: 'Mick Haller, um advogado criminalista que trabalha no banco traseiro de seu carro em Los Angeles, aceita defender um jovem herdeiro acusado de agressão. Logo ele percebe que o caso esconde crimes muito mais graves e ameaça sua própria ética e segurança.',
  },
  {
    searchTitle: 'Carandiru',
    tituloPt: 'Carandiru',
    tipo: 'movie',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Sistema prisional brasileiro, Lei de Execução Penal e direitos dos custodiados.',
    sinopsePt: 'Um médico voluntário passa a atender detentos na Casa de Detenção de São Paulo, ouvindo relatos de vida, conflitos internos e a precariedade do sistema carcerário antes do massacre de 1992.',
  },
  {
    searchTitle: 'Elite Squad',
    tituloPt: 'Tropa de Elite',
    tipo: 'movie',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Segurança pública, uso progressivo da força, prova ilícita e atuação policial.',
    sinopsePt: 'No Rio de Janeiro de 1997, o capitão Nascimento, comandante do BOPE, busca um substituto enquanto conduz operações de alto risco nas favelas cariocas e enfrenta a corrupção dentro das próprias instituições de segurança.',
  },
  {
    searchTitle: 'Judgment at Nuremberg',
    tituloPt: 'Julgamento em Nuremberg',
    tipo: 'movie',
    categoria: 'Direitos Humanos & Constitucional',
    relevancia: 'Direito Internacional Penal, crimes contra a humanidade e positivismo vs. jusnaturalismo.',
    sinopsePt: 'Em 1948, um tribunal militar aliado julga quatro juízes e promotores alemães acusados de aplicar leis nazistas e legitimar atrocidades do regime, levantando profundos debates sobre obediência à lei injusta e responsabilidade moral.',
  },
  {
    searchTitle: 'Erin Brockovich',
    tituloPt: 'Erin Brockovich: Uma Mulher de Talento',
    tipo: 'movie',
    categoria: 'Corporativo & Ética',
    relevancia: 'Responsabilidade civil ambiental, dano moral coletivo e prova pericial.',
    sinopsePt: 'Uma mãe solo sem formação jurídica consegue emprego como assistente em um pequeno escritório e descobre que uma gigantesca empresa de energia contaminou a água de uma cidade inteira, liderando uma ação coletiva histórica.',
  },
  {
    searchTitle: 'Dark Waters',
    tituloPt: 'O Preço da Verdade',
    tipo: 'movie',
    categoria: 'Corporativo & Ética',
    relevancia: 'Direito Ambiental, litígio estratégico contra grandes corporações e dever de reparação.',
    sinopsePt: 'Um advogado especializado em defesa corporativa descobre que a gigante química DuPont despejou substâncias tóxicas por décadas em uma comunidade rural, iniciando uma batalha judicial de quase vinte anos.',
  },
  {
    searchTitle: 'Michael Clayton',
    tituloPt: 'Conduta de Risco',
    tipo: 'movie',
    categoria: 'Corporativo & Ética',
    relevancia: 'Ética na advocacia empresarial, compliance corporativo e responsabilidade civil.',
    sinopsePt: 'Michael Clayton é o responsável por resolver crises sigilosas em um grande escritório de advocacia de Nova York. Quando um colega sofre um colapso ético e ameaça expor um cliente bilionário, Clayton precisa escolher entre sua lealdade profissional e a verdade.',
  },
  {
    searchTitle: 'The Firm',
    tituloPt: 'A Firma',
    tipo: 'movie',
    categoria: 'Corporativo & Ética',
    relevancia: 'Lavagem de dinheiro, sigilo profissional e ética na advocacia societária.',
    sinopsePt: 'Um jovem recém-formado em Direito aceita uma oferta irrecusável de um pequeno e prestigioso escritório em Memphis, mas descobre que a banca atua para o crime organizado e que nenhum advogado jamais saiu vivo de lá.',
  },
  {
    searchTitle: 'The Social Network',
    tituloPt: 'A Rede Social',
    tipo: 'movie',
    categoria: 'Corporativo & Ética',
    relevancia: 'Propriedade intelectual, contratos societários, acordo judicial e mediação.',
    sinopsePt: 'A criação e ascensão meteórica do Facebook em Harvard é narrada a partir de dois processos judiciais bilionários movidos contra Mark Zuckerberg por seu ex-melhor amigo e pelos irmãos Winklevoss, envolvendo propriedade intelectual e diluição societária.',
  },
  {
    searchTitle: 'Better Call Saul',
    tituloPt: 'Better Call Saul',
    tipo: 'tv_series',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Ética profissional, advocacia criminal, estratégias processuais e Direito Civil/Bancário.',
    sinopsePt: 'Antes de se tornar o advogado criminalista Saul Goodman, Jimmy McGill tenta construir uma carreira honesta na advocacia, enfrentando dilemas éticos, processos contra grandes corporações e a gradual transição para a criminalidade.',
  },
  {
    searchTitle: 'Suits',
    tituloPt: 'Suits: Homens de Terno',
    tipo: 'tv_series',
    categoria: 'Corporativo & Ética',
    relevancia: 'Direito Empresarial, fusões e aquisições (M&A), negociação de acordos e exercício ilegal.',
    sinopsePt: 'Um brilhante jovem com memória fotográfica que nunca cursou Direito é contratado por um dos maiores advogados corporativos de Nova York, precisando esconder seu segredo enquanto resolve fusões, litígios e disputas societárias de alto risco.',
  },
  {
    searchTitle: 'How to Get Away with Murder',
    tituloPt: 'Como Defender um Assassino',
    tipo: 'tv_series',
    categoria: 'Tribunal do Júri',
    relevancia: 'Processo Penal, teoria da prova, nulidades e prática forense universitária.',
    sinopsePt: 'Annalise Keating, renomada professora de Direito Penal e advogada de defesa, seleciona cinco alunos brilhantes para trabalhar em seu escritório. O grupo acaba envolvido em uma complexa trama de homicídios e obstrução de justiça.',
  },
  {
    searchTitle: 'American Crime Story',
    tituloPt: 'O Povo contra O.J. Simpson',
    tipo: 'tv_series',
    categoria: 'Tribunal do Júri',
    relevancia: 'Estudo de caso real sobre cadeia de custódia, seleção de jurados e influência midiática.',
    sinopsePt: 'Minissérie documental dramatizada que reconstitui os bastidores jurídicos do julgamento do século, revelando as estratégias da acusação e da defesa, a seleção do júri e os embates sobre provas forenses.',
  },
  {
    searchTitle: 'When They See Us',
    tituloPt: 'Olhos que Condenam',
    tipo: 'tv_series',
    categoria: 'Direitos Humanos & Constitucional',
    relevancia: 'Interrogatório coercitivo, confissão viciada, erro judicial e direitos da juventude.',
    sinopsePt: 'Baseada em fatos reais, a minissérie acompanha cinco adolescentes negros do Harlem injustamente acusados e condenados por um crime brutal no Central Park em 1989, após interrogatórios sem a presença de advogados ou responsáveis.',
  },
  {
    searchTitle: 'The Good Wife',
    tituloPt: 'The Good Wife',
    tipo: 'tv_series',
    categoria: 'Tribunal do Júri',
    relevancia: 'Contencioso cível e criminal, ética na advocacia e Direito Digital.',
    sinopsePt: 'Após um escândalo político e sexual levar seu marido à prisão, Alicia Florrick retoma a carreira de advogada após treze anos afastada, enfrentando casos complexos nos tribunais e disputas internas em um grande escritório de Chicago.',
  },
  {
    searchTitle: 'Law & Order',
    tituloPt: 'Lei e Ordem',
    tipo: 'tv_series',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Da investigação policial ao julgamento pelo Ministério Público e Tribunal.',
    sinopsePt: 'Dividida em duas partes em cada episódio, a série acompanha primeiro a investigação de crimes graves pelos detetives de Nova York e, em seguida, a condução da acusação penal pela promotoria nos tribunais.',
  },
  {
    searchTitle: 'Justiça',
    tituloPt: 'Justiça (Série Brasileira)',
    tipo: 'tv_series',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Sistema penal brasileiro, cumprimento de pena, ressocialização e justiça restaurativa.',
    sinopsePt: 'Quatro histórias independentes se cruzam no Recife envolvendo pessoas presas na mesma noite por diferentes crimes. Sete anos depois, ao deixarem a prisão, cada uma enfrenta os desafios da liberdade, do perdão e da reparação.',
  },
  {
    searchTitle: 'The Mechanism',
    tituloPt: 'O Mecanismo',
    tipo: 'tv_series',
    categoria: 'Direito Penal & Investigação',
    relevancia: 'Colaboração premiada, combate à corrupção e investigação financeira.',
    sinopsePt: 'Inspirada em investigações reais de lavagem de dinheiro e corrupção no Brasil, a série acompanha um delegado da Polícia Federal e sua equipe no desvendamento de um esquema bilionário envolvendo empreiteiras e agentes públicos.',
  },
  {
    searchTitle: 'Making a Murderer',
    tituloPt: 'Making a Murderer',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Documentário sobre falhas periciais, cadeia de custódia e sistema penal acusatório.',
    sinopsePt: 'Filmado ao longo de dez anos, o documentário acompanha a história de Steven Avery, um homem exonerado por exame de DNA após 18 anos preso injustamente, que volta a ser acusado de um novo homicídio pouco depois de processar o condado.',
  },
  {
    searchTitle: 'The Staircase',
    tituloPt: 'A Escada',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Acompanhamento real da estratégia de defesa e perícia criminal em caso de homicídio.',
    sinopsePt: 'Série documental que registra em tempo real o trabalho dos advogados de defesa de Michael Peterson, escritor acusado de matar a própria esposa na escada de casa, expondo perícias médicas e debates processuais.',
  },
  {
    searchTitle: '13th',
    tituloPt: 'A 13ª Emenda',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'História constitucional, encarceramento em massa e políticas criminais.',
    sinopsePt: 'Juristas, historiadores e ativistas analisam a cláusula de exceção da 13ª Emenda à Constituição dos EUA — que aboliu a escravidão, salvo como punição por crime — e sua relação histórica com o encarceramento em massa.',
  },
  {
    searchTitle: 'The Innocence Files',
    tituloPt: 'Os Arquivos da Inocência',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Innocence Project: erros periciais, reconhecimento falho de suspeitos e revisão criminal.',
    sinopsePt: 'A série documental retrata oito casos reais conduzidos pela organização Innocence Project, demonstrando como perícias odontológicas desacreditadas, reconhecimentos falhos e má conduta policial levaram inocentes à condenação.',
  },
  {
    searchTitle: 'Icarus',
    tituloPt: 'Ícaro',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Direito Desportivo internacional, fraude institucional e proteção a denunciantes.',
    sinopsePt: 'Um ciclista amador decide testar os limites do antidoping e acaba entrando em contato com o diretor do laboratório de Moscou, revelando um esquema estatal russo de fraude esportiva e proteção a delatores.',
  },
  {
    searchTitle: 'O Caso Evandro',
    tituloPt: 'O Caso Evandro',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Caso real brasileiro sobre tortura, nulidade de confissões e garantias constitucionais.',
    sinopsePt: 'Investigação jornalística aprofundada sobre o desaparecimento e morte do menino Evandro em Guaratuba (PR) em 1992, revelando gravações inéditas que expõem tortura na obtenção de confissões e falhas graves no processo penal.',
  },
  {
    searchTitle: 'Hot Coffee',
    tituloPt: 'Hot Coffee',
    tipo: 'documentary',
    categoria: 'Documentários Jurídicos',
    relevancia: 'Responsabilidade civil, danos punitivos (punitive damages) e acesso à Justiça.',
    sinopsePt: 'O documentário analisa o famoso caso do café quente do McDonald’s e outras ações cíveis emblemáticas nos EUA para discutir como campanhas corporativas moldaram a opinião pública sobre indenizações e limites ao acesso ao Judiciário.',
  },
];

async function fetchSourceLogoMap(apiKey: string): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  try {
    const res = await fetch(
      `https://api.watchmode.com/v1/sources/?apiKey=${encodeURIComponent(apiKey)}`,
    );
    if (!res.ok) return map;
    const list = await res.json();
    if (Array.isArray(list)) {
      for (const s of list) {
        if (s?.id && s?.logo_100px) {
          map.set(Number(s.id), String(s.logo_100px));
        }
      }
    }
  } catch {
    // Fallback silencioso sem impedir sync
  }
  return map;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('WATCHMODE_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'WATCHMODE_API_KEY não configurada nos secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const sb = createClient(supabaseUrl, serviceRoleKey);

    let body: { offset?: number; limit?: number; force?: boolean; enrichOnly?: boolean } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const logoMap = await fetchSourceLogoMap(apiKey);

    if (body.enrichOnly) {
      const { data: rows, error: fetchErr } = await sb
        .from('tematica_juridica_acervo')
        .select('id, titulo, titulo_original, generos, sources_br');

      if (fetchErr) {
        return new Response(JSON.stringify({ error: fetchErr.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const workByTitle = new Map<string, CuratedWork>();
      for (const w of CURATED_WORKS) {
        workByTitle.set(w.tituloPt.toLowerCase(), w);
        workByTitle.set(w.searchTitle.toLowerCase(), w);
      }

      let updatedCount = 0;
      for (const r of rows || []) {
        const w =
          workByTitle.get(String(r.titulo || '').toLowerCase()) ||
          workByTitle.get(String(r.titulo_original || '').toLowerCase());

        const translatedGenres = Array.isArray(r.generos)
          ? r.generos.map((g: string) => GENRE_PT[g] || g)
          : [];

        const enrichedSources = Array.isArray(r.sources_br)
          ? r.sources_br.map((s: any) => ({
              ...s,
              logo_url: s.logo_url || logoMap.get(Number(s.source_id)) || null,
            }))
          : [];

        const updatePayload: Record<string, any> = {
          generos: translatedGenres,
          sources_br: enrichedSources,
          updated_at: new Date().toISOString(),
        };
        if (w?.sinopsePt) {
          updatePayload.sinopse = w.sinopsePt;
        }

        const { error: upErr } = await sb
          .from('tematica_juridica_acervo')
          .update(updatePayload)
          .eq('id', r.id);

        if (!upErr) updatedCount++;
      }

      return new Response(
        JSON.stringify({ enrichOnly: true, updatedCount, logosLoaded: logoMap.size }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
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
      ]),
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
          apiKey,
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
          apiKey,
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
            logo_url: logoMap.get(Number(s.source_id)) || null,
          }));

        const payload = {
          watchmode_id: Number(d.id || match.id),
          imdb_id: d.imdb_id || null,
          tmdb_id: d.tmdb_id ? Number(d.tmdb_id) : null,
          titulo: work.tituloPt,
          titulo_original: d.original_title || d.title || work.searchTitle,
          tipo: work.tipo,
          categoria_juridica: work.categoria,
          sinopse: work.sinopsePt || d.plot_overview || null,
          relevancia_juridica: work.relevancia,
          ano: d.year ? Number(d.year) : null,
          duracao_min: d.runtime_minutes ? Number(d.runtime_minutes) : null,
          nota_critica: d.user_rating ? Number(d.user_rating) : null,
          poster_url: d.poster || null,
          backdrop_url: d.backdrop || null,
          trailer_url: d.trailer || null,
          generos: Array.isArray(d.genre_names)
            ? d.genre_names.map((g: string) => GENRE_PT[g] || g)
            : [],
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
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: String(err?.message || err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
