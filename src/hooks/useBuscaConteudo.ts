import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { localDb } from '@/services/localDb';
import animacoesHomeRaw from '@/data/animacoesHomeCatalog.json';
import { formatAnimacaoTitulo, type AnimacaoHomeItem } from '@/data/animacoesTypes';

export type ConteudoTipo =
  | 'videoaula'
  | 'livro'
  | 'blog'
  | 'resumo'
  | 'noticia'
  | 'obra'
  | 'dicionario'
  | 'artigo'
  | 'sumula'
  | 'tese'
  | 'informativo'
  | 'pesquisa'
  | 'animacao'
  | 'audioaula'
  | 'funcao';

/** Grupos de busca: abas "Tudo", "Conteúdo" e "Jurisprudência". */
export type ConteudoGrupo = 'tudo' | 'conteudo' | 'jurisprudencia';

export const TIPOS_CONTEUDO: ConteudoTipo[] = [
  'videoaula', 'livro', 'blog', 'resumo', 'noticia', 'obra', 'dicionario', 'artigo', 'animacao', 'audioaula', 'funcao',
];

export const TIPOS_JURISPRUDENCIA: ConteudoTipo[] = [
  'sumula', 'tese', 'informativo', 'pesquisa',
];

const APP_FUNCOES_BUSCA = [
  { id: 'fn-vademecum', title: 'Vade Mecum Digital', subtitle: 'Leis, Códigos e Estatutos', route: '/vademecum', keywords: 'vade mecum leis codigos constituicao estatutos' },
  { id: 'fn-questoes', title: 'Banco de Questões', subtitle: 'Questões comentadas e filtros OAB/Concursos', route: '/questoes', keywords: 'questoes oab provas simulado praticar' },
  { id: 'fn-flashcards', title: 'Flashcards Jurídicos', subtitle: 'Revisão espaçada por matéria', route: '/flashcards', keywords: 'flashcards revisao memorizar cartoes' },
  { id: 'fn-audioaulas', title: 'Audioaulas', subtitle: 'Aulas em áudio por disciplina', route: '/audioaulas', keywords: 'audioaulas audio ouvir podcast aulas' },
  { id: 'fn-audiobooks', title: 'Audiobooks Jurídicos', subtitle: 'Livros e clássicos narrados', route: '/audiobooks', keywords: 'audiobooks livros narrados exploradores cavernas' },
  { id: 'fn-pilulas', title: 'Pílulas do Conhecimento', subtitle: 'Conceitos essenciais em minutos', route: '/pilulas', keywords: 'pilulas resumo rapido audio' },
  { id: 'fn-bibliotecas', title: 'Bibliotecas & Clássicos', subtitle: 'Acervo completo de livros jurídicos', route: '/bibliotecas', keywords: 'biblioteca livros classicos estudos oab' },
  { id: 'fn-resumos', title: 'Resumos Jurídicos', subtitle: 'Sínteses, Cornell e Feynman', route: '/resumos-juridicos', keywords: 'resumos mapas cornell feynman' },
  { id: 'fn-animacoes', title: 'Animações Jurídicas', subtitle: 'Histórias interativas e conceituais', route: '/animacoes', keywords: 'animacoes videos interativas conceituais' },
  { id: 'fn-tematica', title: 'Temática Jurídica', subtitle: 'Filmes, séries e documentários jurídicos', route: '/ferramentas/tematica-juridica', keywords: 'tematica juridica filmes series documentarios cinema watchmode' },
  { id: 'fn-dicionario', title: 'Dicionário Jurídico', subtitle: 'Termos e expressões em latim', route: '/ferramentas/dicionario', keywords: 'dicionario termos latim significado' },
  { id: 'fn-noticias', title: 'Notícias Jurídicas', subtitle: 'Atualidades dos tribunais', route: '/noticias', keywords: 'noticias stf stj atualidades' },
  { id: 'fn-aulas', title: 'Aulas Interativas', subtitle: 'Trilhas guiadas por disciplina', route: '/aulas', keywords: 'aulas interativas trilhas modulos' },
];

function searchLocalExtra(q: string, tipo: ConteudoTipo | ConteudoGrupo | 'tudo'): ConteudoResultado[] {
  const norm = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const out: ConteudoResultado[] = [];

  if (tipo === 'tudo' || tipo === 'conteudo' || tipo === 'funcao') {
    for (const fn of APP_FUNCOES_BUSCA) {
      const hay = `${fn.title} ${fn.subtitle} ${fn.keywords}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (hay.includes(norm)) {
        out.push({
          entity_type: 'funcao',
          entity_id: fn.id,
          entity_table: 'app_funcoes',
          title: fn.title,
          subtitle: fn.subtitle,
          snippet: null,
          thumb_url: null,
          route: fn.route,
          score: fn.title.toLowerCase().includes(norm) ? 4.2 : 2.5,
        });
      }
    }
  }

  if (tipo === 'tudo' || tipo === 'conteudo' || tipo === 'animacao') {
    const catalog = animacoesHomeRaw as AnimacaoHomeItem[];
    let count = 0;
    for (const item of catalog) {
      if (count >= 8) break;
      const tituloLimpo = formatAnimacaoTitulo(item.tituloHtml || item.titulo);
      const hay = `${tituloLimpo} ${item.categoria} ${item.artigoRef || ''} ${item.exameRef || ''}`
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (hay.includes(norm)) {
        out.push({
          entity_type: 'animacao',
          entity_id: item.slug,
          entity_table: 'animacoesHomeCatalog',
          title: tituloLimpo,
          subtitle: item.categoria,
          snippet: item.artigoRef || item.exameRef || null,
          thumb_url: item.capaThumbR2Url || item.capaR2Url || null,
          route: `/animacoes/${item.slug}`,
          score: tituloLimpo.toLowerCase().includes(norm) ? 3.2 : 1.8,
        });
        count++;
      }
    }
  }

  return out;
}

export interface ConteudoResultado {
  entity_type: ConteudoTipo;
  entity_id: string;
  entity_table: string;
  title: string;
  subtitle: string | null;
  snippet: string | null;
  thumb_url: string | null;
  route: string;
  score: number;
}

const searchCache = new Map<string, ConteudoResultado[]>();
const MAX_CACHE_SIZE = 50;

function getCacheKey(termo: string, tipo: string, buscaIA: boolean = false): string {
  return `${tipo}:${buscaIA ? 'ia' : 'normal'}:${termo.trim().toLowerCase()}`;
}

export function prefetchBusca(termo: string, tipo: ConteudoTipo | ConteudoGrupo | 'tudo' = 'tudo') {
  const q = termo.trim();
  // Exige no mínimo 3 caracteres para evitar full-scans pesados e timeouts no Postgres com termos de 2 letras
  if (q.length < 3) return;
  const cacheKey = getCacheKey(q, tipo);
  if (searchCache.has(cacheKey)) return;

  (async () => {
    try {
      const { data, error } = await supabase.rpc('buscar_conteudo', {
        _termo: q,
        _tipo: tipo === 'tudo' ? null : tipo,
        _limit: 30,
      });
      if (!error && Array.isArray(data)) {
        if (searchCache.size >= MAX_CACHE_SIZE) {
          const firstKey = searchCache.keys().next().value;
          if (firstKey) searchCache.delete(firstKey);
        }
        searchCache.set(cacheKey, data as ConteudoResultado[]);
      }
    } catch {
      // ignora erros no prefetch
    }
  })();
}

export function useBuscaConteudo(
  termo: string,
  tipo: ConteudoTipo | ConteudoGrupo | 'tudo' = 'tudo',
  buscaIA: boolean = false
) {
  const [resultados, setResultados] = useState<ConteudoResultado[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = termo.trim();
    if (q.length < 3) {
      setResultados([]);
      setLoading(false);
      return;
    }

    const cacheKey = getCacheKey(q, tipo, buscaIA);
    if (searchCache.has(cacheKey)) {
      setResultados(searchCache.get(cacheKey)!);
      setLoading(false);
      return;
    }

    setLoading(true);
    let isMounted = true;
    
    // Item 22: Debounce agressivo na digitação para evitar N+1 requests
    const timeoutId = setTimeout(async () => {
      try {
        let resultsOnline: ConteudoResultado[] = [];
        let errorOnline = null;

        // 1. Tenta Supabase (online ou Edge Function)
        if (navigator.onLine !== false) {
          if (buscaIA) {
            // Busca Semântica
            const { data, error } = await supabase.functions.invoke('semantic-search', {
              body: { query: q }
            });
            errorOnline = error;
            if (!error && data?.results) {
              resultsOnline = data.results.map((r: any) => ({
                entity_type: 'artigo',
                entity_id: r.id,
                entity_table: r.lei_id || 'vade_mecum_artigos',
                title: `Art. ${r.numero}`,
                subtitle: `Busca IA ${(r.similarity * 100).toFixed(1)}% match`,
                snippet: r.texto,
                thumb_url: null,
                route: `/vademecum/${r.lei_id}?art=${r.numero}`,
                score: r.similarity * 100,
              }));
            }
          } else {
            // Busca textual padrão
            const { data, error } = await supabase.rpc('buscar_conteudo', {
              _termo: q,
              _tipo: tipo === 'tudo' ? null : tipo,
              _limit: 30,
            });
            errorOnline = error;
            if (!error && Array.isArray(data)) {
              resultsOnline = data as ConteudoResultado[];
            }
          }
        }

        // 2. Tenta localDb (offline)
        let resultsOffline: ConteudoResultado[] = [];
        if (localDb.available && (tipo === 'tudo' || tipo === 'conteudo' || tipo === 'artigo')) {
          const res = await localDb.searchArtigos(q, 15);
          resultsOffline = res.map((r: any) => ({
            entity_type: 'artigo',
            entity_id: r.id,
            entity_table: r.lei, // O nome da tabela que foi salvo no sqlite
            title: `${r.lei.toUpperCase()} - Art. ${r.numero}`,
            subtitle: r.titulo || null,
            snippet: r.texto,
            thumb_url: null,
            route: `/vademecum/${r.lei}?art=${r.numero}`,
            score: 100,
          }));
        }

        if (!isMounted) return;

        // 3. Mescla os resultados priorizando online + local (Animações/Funções) + offline
        const localExtras = searchLocalExtra(q, tipo);
        const combined = [...localExtras, ...resultsOnline];
        for (const off of resultsOffline) {
          if (!combined.some(c => c.entity_type === 'artigo' && c.entity_id === off.entity_id)) {
            combined.push(off);
          }
        }
        combined.sort((a, b) => (b.score || 0) - (a.score || 0));

        if (!errorOnline || combined.length > 0) {
          if (searchCache.size >= MAX_CACHE_SIZE) {
            const firstKey = searchCache.keys().next().value;
            if (firstKey) searchCache.delete(firstKey);
          }
          searchCache.set(cacheKey, combined);
          setResultados(combined);

          if (navigator.onLine !== false) {
            supabase.from('search_hits').insert({
              termo: q,
              termo_norm: q.toLowerCase(),
              tipo: tipo === 'tudo' ? null : tipo,
            }).then(() => {});

            import('@/lib/appEvents')
              .then(({ appEvents }) => appEvents.search(q, combined.length))
              .catch(() => {});
          }
        } else {
          setResultados([]);
        }
      } catch (e) {
        if (isMounted) setResultados([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }, 250); // 250ms debounce único

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [termo, tipo, buscaIA]);

  return { resultados, loading };
}
