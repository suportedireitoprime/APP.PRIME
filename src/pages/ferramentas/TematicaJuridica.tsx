import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Clapperboard,
  ExternalLink,
  Film,
  Play,
  Scale,
  Search,
  Sparkles,
  Star,
  Tv,
  Video,
  X,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useIsDesktop } from '@/hooks/use-desktop';
import DesktopPageLayout from '@/components/layout/DesktopPageLayout';
import { PageHeader } from '@/components/vademecum/navigation/PageHeader';
import { ShapeGrid } from '@/components/ui/ShapeGrid';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { haptic } from '@/lib/nativeHaptics';

export interface WatchmodeSourceBR {
  source_id: number;
  name: string;
  type: string;
  web_url: string | null;
  ios_url: string | null;
  android_url: string | null;
  format: string | null;
  price: number | null;
}

export interface TematicaJuridicaItem {
  id: string;
  watchmode_id: number;
  imdb_id: string | null;
  tmdb_id: number | null;
  titulo: string;
  titulo_original: string | null;
  tipo: 'movie' | 'tv_series' | 'documentary';
  categoria_juridica: string;
  sinopse: string | null;
  relevancia_juridica: string | null;
  ano: number | null;
  duracao_min: number | null;
  nota_critica: number | null;
  poster_url: string | null;
  backdrop_url: string | null;
  trailer_url: string | null;
  generos: string[] | null;
  sources_br: WatchmodeSourceBR[] | null;
}

type TipoFiltro = 'all' | 'movie' | 'tv_series' | 'documentary';

const TIPO_TABS: Array<{ id: TipoFiltro; label: string; icon: typeof Film }> = [
  { id: 'all', label: 'Todos', icon: Clapperboard },
  { id: 'movie', label: 'Filmes', icon: Film },
  { id: 'tv_series', label: 'Séries', icon: Tv },
  { id: 'documentary', label: 'Documentários', icon: Video },
];

const TIPO_LABEL: Record<TematicaJuridicaItem['tipo'], string> = {
  movie: 'Filme',
  tv_series: 'Série',
  documentary: 'Documentário',
};

const SOURCE_TYPE_LABEL: Record<string, string> = {
  sub: 'Assinatura',
  free: 'Gratuito',
  ads: 'Com anúncios',
  rent: 'Aluguel',
  buy: 'Compra',
};

export default function TematicaJuridica() {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();

  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltro>('all');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('Todas');
  const [streamingFiltro, setStreamingFiltro] = useState<string>('Todos');
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<TematicaJuridicaItem | null>(null);

  const { data: acervo = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['tematica-juridica-acervo'],
    staleTime: 1000 * 60 * 30,
    queryFn: async (): Promise<TematicaJuridicaItem[]> => {
      const { data, error } = await (supabase
        .from('tematica_juridica_acervo' as any)
        .select(
          'id, watchmode_id, imdb_id, tmdb_id, titulo, titulo_original, tipo, categoria_juridica, sinopse, relevancia_juridica, ano, duracao_min, nota_critica, poster_url, backdrop_url, trailer_url, generos, sources_br',
        )
        .order('nota_critica', { ascending: false, nullsFirst: false }) as any);

      if (error) throw error;
      return (data ?? []) as TematicaJuridicaItem[];
    },
  });

  const categorias = useMemo(() => {
    const set = new Set<string>();
    for (const item of acervo) {
      if (item.categoria_juridica) set.add(item.categoria_juridica);
    }
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))];
  }, [acervo]);

  const streamings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of acervo) {
      const seen = new Set<string>();
      for (const s of item.sources_br ?? []) {
        if (s?.name && !seen.has(s.name)) {
          seen.add(s.name);
          counts.set(s.name, (counts.get(s.name) ?? 0) + 1);
        }
      }
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name]) => name);
    return ['Todos', ...sorted];
  }, [acervo]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return acervo.filter((item) => {
      if (tipoFiltro !== 'all' && item.tipo !== tipoFiltro) return false;
      if (categoriaFiltro !== 'Todas' && item.categoria_juridica !== categoriaFiltro) return false;
      if (
        streamingFiltro !== 'Todos' &&
        !(item.sources_br ?? []).some((s) => s.name === streamingFiltro)
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.titulo,
        item.titulo_original,
        item.categoria_juridica,
        item.sinopse,
        item.relevancia_juridica,
        ...(item.generos ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [acervo, tipoFiltro, categoriaFiltro, streamingFiltro, busca]);

  const handleSelectItem = (item: TematicaJuridicaItem) => {
    haptic.selection();
    setSelecionado(item);
  };

  const resetFilters = () => {
    haptic.selection();
    setTipoFiltro('all');
    setCategoriaFiltro('Todas');
    setStreamingFiltro('Todos');
    setBusca('');
  };

  const content = (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#0D0D0D] text-white">
      <div className="pointer-events-none fixed inset-0 z-0 opacity-35">
        <ShapeGrid />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1600px] px-4 pb-[calc(6rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] pt-[calc(1rem+var(--sai-top,env(safe-area-inset-top,0px)))] sm:px-6 lg:px-8 lg:pb-12">
        {!isDesktop && (
          <div className="mb-4">
            <PageHeader
              title="Temática Jurídica"
              subtitle="Filmes, séries e documentários sobre Direito"
              onBack={() => navigate('/ferramentas')}
              variant="dark"
            />
          </div>
        )}

        {/* Hero / Header Desktop */}
        <div className="mb-6 rounded-2xl border border-white/10 bg-zinc-950/80 p-5 backdrop-blur-md sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-violet-300">
                <Scale className="h-3.5 w-3.5" />
                Cinema &amp; Direito
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Temática Jurídica
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                Curadoria de filmes, séries e documentários jurídicos com análise de relevância e
                plataformas de streaming no Brasil.
              </p>
            </div>

            {/* Busca */}
            <div className="relative w-full lg:w-96">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar título, tema ou ramo jurídico..."
                aria-label="Buscar obras jurídicas"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-zinc-900/90 pl-10 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Abas de Tipo */}
          <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Tipo de obra">
            {TIPO_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = tipoFiltro === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    haptic.selection();
                    setTipoFiltro(tab.id);
                  }}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/25'
                      : 'border border-white/10 bg-zinc-900/70 text-zinc-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Chips de Categoria Jurídica */}
          {categorias.length > 1 && (
            <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
              {categorias.map((cat) => {
                const active = categoriaFiltro === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      setCategoriaFiltro(cat);
                    }}
                    className={`min-h-[40px] shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-zinc-900/80 text-zinc-400 ring-1 ring-white/10 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Filtro por Streaming BR */}
          {streamings.length > 1 && (
            <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Onde assistir:
              </span>
              {streamings.map((st) => {
                const active = streamingFiltro === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      setStreamingFiltro(st);
                    }}
                    className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                        : 'bg-zinc-900/60 text-zinc-400 ring-1 ring-white/10 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Estado de Carregamento / Erro / Lista */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[2/3] animate-pulse rounded-2xl border border-white/10 bg-zinc-900/70"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-8 text-center">
            <p className="text-sm text-red-300">
              Não foi possível carregar o acervo jurídico agora.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 inline-flex min-h-[48px] items-center rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-500"
            >
              Tentar novamente
            </button>
          </div>
        ) : filtrados.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-10 text-center">
            <Film className="mx-auto mb-3 h-10 w-10 text-zinc-500" />
            <p className="text-base font-medium text-white">Nenhuma obra encontrada</p>
            <p className="mt-1 text-sm text-zinc-400">
              Ajuste os filtros de categoria, streaming ou termo de busca.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[48px] items-center rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between text-xs text-zinc-400">
              <span>
                {filtrados.length} {filtrados.length === 1 ? 'obra encontrada' : 'obras encontradas'}
              </span>
              {(tipoFiltro !== 'all' ||
                categoriaFiltro !== 'Todas' ||
                streamingFiltro !== 'Todos' ||
                busca.trim() !== '') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-violet-400 hover:text-violet-300"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filtrados.map((item) => {
                const uniqueSources = Array.from(
                  new Set((item.sources_br ?? []).map((s) => s.name).filter(Boolean)),
                ).slice(0, 2);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/90 text-left transition-transform duration-200 hover:-translate-y-1 hover:border-violet-500/50 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-900">
                      {item.poster_url ? (
                        <img
                          src={item.poster_url}
                          alt={`Pôster de ${item.titulo}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950">
                          <Clapperboard className="h-10 w-10 text-zinc-600" />
                        </div>
                      )}

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />

                      <span className="absolute left-2.5 top-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-zinc-200 backdrop-blur-sm">
                        {TIPO_LABEL[item.tipo]}
                      </span>

                      {item.nota_critica !== null && (
                        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-sm">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {item.nota_critica.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                      <div>
                        <span className="inline-block rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                          {item.categoria_juridica}
                        </span>
                        <h2 className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-white">
                          {item.titulo}
                        </h2>
                        {item.ano && (
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {item.ano}
                            {item.duracao_min ? ` • ${item.duracao_min} min` : ''}
                          </p>
                        )}
                      </div>

                      {uniqueSources.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {uniqueSources.map((src) => (
                            <span
                              key={src}
                              className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Modal de Detalhes */}
      <Dialog open={!!selecionado} onOpenChange={(open) => !open && setSelecionado(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-white/10 bg-zinc-950 p-0 text-white">
          {selecionado && (
            <>
              {(selecionado.backdrop_url || selecionado.poster_url) && (
                <div className="relative h-52 w-full overflow-hidden bg-zinc-900 sm:h-64">
                  <img
                    src={selecionado.backdrop_url || selecionado.poster_url || ''}
                    alt={selecionado.titulo}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/50 to-transparent" />
                </div>
              )}

              <div className="space-y-5 p-6">
                <DialogHeader className="text-left">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-violet-500/20 px-2.5 py-1 text-xs font-semibold text-violet-300">
                      {selecionado.categoria_juridica}
                    </span>
                    <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200">
                      {TIPO_LABEL[selecionado.tipo]}
                    </span>
                    {selecionado.ano && (
                      <span className="text-xs text-zinc-400">{selecionado.ano}</span>
                    )}
                    {selecionado.duracao_min && (
                      <span className="text-xs text-zinc-400">{selecionado.duracao_min} min</span>
                    )}
                    {selecionado.nota_critica !== null && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {selecionado.nota_critica.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <DialogTitle className="text-xl font-bold text-white sm:text-2xl">
                    {selecionado.titulo}
                  </DialogTitle>
                  {selecionado.titulo_original &&
                    selecionado.titulo_original !== selecionado.titulo && (
                      <p className="text-xs text-zinc-400">
                        Título original: {selecionado.titulo_original}
                      </p>
                    )}
                </DialogHeader>

                {selecionado.relevancia_juridica && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Relevância Jurídica
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-200">
                      {selecionado.relevancia_juridica}
                    </p>
                  </div>
                )}

                {selecionado.sinopse && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Sinopse
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-300">{selecionado.sinopse}</p>
                  </div>
                )}

                {selecionado.generos && selecionado.generos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selecionado.generos.map((g) => (
                      <span
                        key={g}
                        className="rounded-full border border-white/10 bg-zinc-900 px-3 py-1 text-xs text-zinc-300"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}

                {/* Onde assistir no Brasil */}
                <div>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Onde Assistir no Brasil
                  </h3>
                  {selecionado.sources_br && selecionado.sources_br.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {selecionado.sources_br.map((src, idx) => {
                        const href = src.web_url || src.android_url || src.ios_url;
                        const labelTipo = SOURCE_TYPE_LABEL[src.type] ?? src.type;
                        return (
                          <a
                            key={`${src.source_id}-${src.type}-${idx}`}
                            href={href ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (!href) e.preventDefault();
                            }}
                            className="flex min-h-[48px] items-center justify-between rounded-xl border border-white/10 bg-zinc-900/90 px-3.5 py-2.5 text-sm transition-colors hover:border-emerald-500/50 hover:bg-zinc-900"
                          >
                            <div>
                              <p className="font-medium text-white">{src.name}</p>
                              <p className="text-xs text-zinc-400">
                                {labelTipo}
                                {src.format ? ` • ${src.format}` : ''}
                                {src.price ? ` • R$ ${src.price.toFixed(2)}` : ''}
                              </p>
                            </div>
                            {href && <ExternalLink className="h-4 w-4 shrink-0 text-emerald-400" />}
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-white/10 bg-zinc-900/60 p-3 text-xs text-zinc-400">
                      Nenhuma plataforma brasileira indexada no momento para esta obra.
                    </p>
                  )}
                </div>

                {selecionado.trailer_url && (
                  <div className="pt-1">
                    <a
                      href={selecionado.trailer_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 sm:w-auto"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      Assistir Trailer
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  if (isDesktop) {
    return (
      <DesktopPageLayout
        activeId="ferramentas"
        title="Temática Jurídica"
        subtitle="Filmes, séries e documentários sobre Direito"
        wide
        hideTabs
      >
        {content}
      </DesktopPageLayout>
    );
  }

  return content;
}
