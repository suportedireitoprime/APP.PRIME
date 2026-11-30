import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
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
import BibliotecaHeroWave from '@/components/biblioteca/BibliotecaHeroWave';
import CarouselDots from '@/components/vademecum/home/carousel/CarouselDots';
import { ShapeGrid } from '@/components/ui/ShapeGrid';
import { cdnImg, prefetchImages } from '@/lib/cdnImg';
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
  logo_url?: string | null;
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

const HERO_TABS: Array<{ id: TipoFiltro; label: string; icon: typeof Film }> = [
  { id: 'all', label: 'Todos', icon: Clapperboard },
  { id: 'movie', label: 'Filmes', icon: Film },
  { id: 'tv_series', label: 'Séries', icon: Tv },
  { id: 'documentary', label: 'Docs', icon: Video },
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

const CATEGORY_THEMES: Record<
  string,
  {
    shortTitle: string;
    gradient: string;
    accentColor: string;
    subtitle: string;
  }
> = {
  'Tribunal do Júri': {
    shortTitle: 'Júri',
    gradient: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 55%, #1E1B4B 100%)',
    accentColor: '#C084FC',
    subtitle: 'Grandes julgamentos, oratória e dilemas no banco dos réus',
  },
  'Direito Penal & Investigação': {
    shortTitle: 'Penal',
    gradient: 'linear-gradient(135deg, #450A0A 0%, #991B1B 55%, #1F1215 100%)',
    accentColor: '#F87171',
    subtitle: 'Criminologia, investigação forense e processo penal na prática',
  },
  'Corporativo & Ética': {
    shortTitle: 'Corporativo',
    gradient: 'linear-gradient(135deg, #064E3B 0%, #047857 55%, #0B1F1A 100%)',
    accentColor: '#34D399',
    subtitle: 'Advocacia empresarial, compliance, poder e ética profissional',
  },
  'Direitos Humanos & Constitucional': {
    shortTitle: 'Constitucional',
    gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 55%, #1C1208 100%)',
    accentColor: '#FBBF24',
    subtitle: 'Garantias fundamentais, justiça social e história constitucional',
  },
  'Documentários Jurídicos': {
    shortTitle: 'Documentários',
    gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0369A1 55%, #0A1929 100%)',
    accentColor: '#38BDF8',
    subtitle: 'Casos reais, bastidores do sistema de justiça e investigações',
  },
};

const DEFAULT_CATEGORY_THEME = {
  shortTitle: 'Acervo',
  gradient: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 55%, #1E1B4B 100%)',
  accentColor: '#C084FC',
  subtitle: 'Obras jurídicas selecionadas',
};

interface TematicaCarrosselProps {
  title: string;
  subtitle: string;
  gradient: string;
  accentColor: string;
  items: TematicaJuridicaItem[];
  onSelect: (item: TematicaJuridicaItem) => void;
  onVerTodos?: () => void;
}

const TematicaCarrossel = memo(function TematicaCarrossel({
  title,
  subtitle,
  gradient,
  accentColor,
  items,
  onSelect,
  onVerTodos,
}: TematicaCarrosselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const h = child as HTMLElement;
      const c = h.offsetLeft + h.clientWidth / 2;
      const d = Math.abs(c - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    setActiveIndex(bestIdx);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  if (!items.length) return null;

  return (
    <section className="space-y-3 pt-1">
      <div className="relative z-10 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0 flex-1">
          <h2 className="mb-0.5 flex items-center gap-2 font-display text-[15px] font-bold uppercase tracking-wider text-white sm:text-[16px]">
            <span
              className="h-5 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>{title}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
              {items.length}
            </span>
          </h2>
          <p className="ml-3 truncate font-sans text-[11.5px] leading-snug text-white/60 sm:text-[12px]">
            {subtitle}
          </p>
        </div>

        {onVerTodos && items.length > 2 && (
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              onVerTodos();
            }}
            className="group mt-0.5 inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold text-white/90 shadow-sm backdrop-blur-md transition-all hover:text-white active:scale-95"
            style={{
              backgroundColor: `${accentColor}20`,
              borderColor: `${accentColor}40`,
            }}
          >
            <span>Ver todos</span>
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        )}
      </div>

      <div
        ref={scrollerRef}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] sm:-mx-6 sm:px-6 md:gap-4 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, i) => {
          const isActive = i === activeIndex;

          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => {
                haptic.selection();
                onSelect(item);
              }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.2) }}
              className="w-[86%] shrink-0 snap-center cursor-pointer text-left focus-visible:outline-none active:scale-[0.99] sm:w-[48%] md:w-[46%] lg:w-[32%] xl:w-[24%]"
            >
              <div
                style={{ background: gradient }}
                className={`relative flex h-[148px] w-full transform-gpu overflow-hidden rounded-2xl border border-white/15 shadow-md transition-all duration-300 will-change-transform ${
                  isActive ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-90'
                }`}
              >
                {/* Pôster */}
                <div className="relative z-[1] flex h-full w-[104px] shrink-0 items-center justify-center px-2.5">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Clapperboard className="h-8 w-8 text-white/25" />
                  </div>
                  {item.poster_url && (
                    <img
                      src={cdnImg(item.poster_url, 240)}
                      alt={`Pôster de ${item.titulo}`}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="relative z-[2] h-[122px] w-[82px] rounded-md object-cover bg-zinc-900"
                      style={{
                        boxShadow:
                          '0 14px 26px -8px rgba(0,0,0,0.75), 0 6px 12px -4px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.15)',
                      }}
                    />
                  )}
                  {item.nota_critica !== null && (
                    <span className="absolute bottom-2.5 left-3 z-[3] inline-flex items-center gap-0.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                      <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                      {item.nota_critica.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Conteúdo à direita */}
                <div className="relative z-[1] flex min-w-0 flex-1 flex-col justify-between px-3 py-3 pr-10">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                      {TIPO_LABEL[item.tipo]}
                    </span>
                    {item.ano && (
                      <span className="text-[11px] font-medium text-white/75">
                        {item.ano}
                        {item.duracao_min ? ` · ${item.duracao_min}m` : ''}
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-2 font-display text-[14px] font-semibold leading-snug text-white drop-shadow-sm">
                    {item.titulo}
                  </p>

                  <p className="line-clamp-1 text-[11px] text-white/70">
                    {item.relevancia_juridica || item.categoria_juridica}
                  </p>

                  <div className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-white/20 shadow-md backdrop-blur-md">
                    <ArrowUpRight className="h-3.5 w-3.5 text-white" strokeWidth={2.2} />
                  </div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      <CarouselDots total={items.length} activeIndex={activeIndex} />
    </section>
  );
});

export default function TematicaJuridica() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDesktop = useIsDesktop();

  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltro>('all');
  const [categoriaExpandida, setCategoriaExpandida] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<TematicaJuridicaItem | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (!selecionado) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelecionado(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selecionado]);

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

  // Abre diretamente em tela cheia quando navegado via carrossel (?id=...)
  useEffect(() => {
    const targetId = searchParams.get('id');
    if (!targetId || !acervo.length) return;
    const found = acervo.find((i) => i.id === targetId);
    if (found) {
      setSelecionado(found);
      setSearchParams({}, { replace: true });
    }
  }, [acervo, searchParams, setSearchParams]);

  // Pré-aquecimento de cache em memória para capas instantâneas (0ms)
  useEffect(() => {
    if (!acervo.length) return;
    prefetchImages(
      acervo.map((i) => i.poster_url).filter((u): u is string => Boolean(u)),
      240,
    );
  }, [acervo]);

  const heroBackdrop = useMemo(() => {
    const withBackdrop = acervo.find((i) => i.backdrop_url || i.poster_url);
    return withBackdrop?.backdrop_url || withBackdrop?.poster_url || null;
  }, [acervo]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return acervo.filter((item) => {
      if (tipoFiltro !== 'all' && item.tipo !== tipoFiltro) return false;
      if (categoriaExpandida && item.categoria_juridica !== categoriaExpandida) return false;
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
  }, [acervo, tipoFiltro, categoriaExpandida, busca]);

  const gruposPorCategoria = useMemo(() => {
    const map = new Map<string, TematicaJuridicaItem[]>();
    for (const item of filtrados) {
      const cat = item.categoria_juridica || 'Geral';
      const list = map.get(cat) ?? [];
      list.push(item);
      map.set(cat, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filtrados]);

  const isListMode =
    busca.trim() !== '' || categoriaExpandida !== null || tipoFiltro !== 'all';

  const resetFilters = () => {
    haptic.selection();
    setTipoFiltro('all');
    setCategoriaExpandida(null);
    setBusca('');
  };

  const mainView = (
    <div className="relative min-h-dvh w-full max-w-full overflow-x-hidden bg-[#0D0D0D] text-white pb-[calc(6rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] lg:pb-12">
      <div className="pointer-events-none fixed inset-0 z-0 opacity-30">
        <ShapeGrid />
      </div>

      <div className="relative z-10 flex flex-col">
        {/* ── Painel Principal Full-Bleed (Padrão BibliotecaHero) ── */}
        <section
          className="relative isolate flex min-h-[255px] flex-col justify-between overflow-hidden rounded-b-[32px] bg-[#090214] pt-[var(--sai-top,env(safe-area-inset-top,0px))] shadow-2xl shadow-black/80 xs:min-h-[270px] sm:min-h-[290px]"
          aria-label="Painel Principal de Temática Jurídica"
        >
          <div
            className="pointer-events-none absolute -top-[1200px] left-0 right-0 -z-10 h-[1200px]"
            style={{ backgroundColor: '#090214' }}
            aria-hidden="true"
          />

          {heroBackdrop && (
            <img
              src={cdnImg(heroBackdrop, 960)}
              alt="Cinema e Direito"
              aria-hidden="true"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-55"
            />
          )}

          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#090512]/95 via-[#120824]/75 to-[#090512]/35" />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-transparent to-black/35" />
          <BibliotecaHeroWave />

          {/* Cabeçalho Superior Transparente sobre a Capa */}
          {!isDesktop && (
            <header className="relative z-20 flex items-center justify-between px-3 pt-2.5 pb-1 xs:px-4 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  haptic.light();
                  navigate('/ferramentas');
                }}
                aria-label="Voltar para Ferramentas"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-white/10 bg-black/40 text-white shadow-md backdrop-blur-md transition-colors hover:bg-black/60 active:scale-95 xs:h-12 xs:w-12"
              >
                <ArrowLeft className="h-5 w-5 xs:h-6 xs:w-6" strokeWidth={2.4} />
              </button>
            </header>
          )}

          {/* Conteúdo da Capa */}
          <div className="relative z-10 flex flex-1 flex-col justify-center px-5 pb-4 pt-3 sm:px-8">
            <div className="flex max-w-md flex-col items-start text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-black/45 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-purple-200">
                <Scale className="h-3 w-3 text-purple-300" />
                CINEMA &amp; DIREITO
              </div>

              <h1 className="mt-1.5 leading-tight tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                <span className="font-serif text-2xl font-semibold text-white sm:text-[30px]">
                  Temática{' '}
                </span>
                <span className="font-serif text-2xl font-bold italic text-[#D8B4FE] sm:text-[30px]">
                  Jurídica
                </span>
              </h1>

              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-5 w-[3px] shrink-0 rounded-full bg-gradient-to-b from-[#C084FC] to-[#6D28D9]" />
                <p className="line-clamp-1 text-xs text-white/90 drop-shadow-sm">
                  {isLoading
                    ? 'Carregando acervo...'
                    : `${acervo.length} filmes, séries e documentários selecionados`}
                </p>
              </div>
            </div>
          </div>

          {/* Barra Inferior Integrada: Todos | Filmes | Séries | Docs */}
          <div
            className="relative z-10 grid grid-cols-4 divide-x divide-white/10 border-t border-white/10 bg-black/60 backdrop-blur-md"
            role="tablist"
            aria-label="Filtrar por tipo"
          >
            {HERO_TABS.map((tab) => {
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
                    setCategoriaExpandida(null);
                  }}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-2 sm:text-xs ${
                    active
                      ? 'bg-violet-600/30 text-white'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#D8B4FE]' : 'text-white/70'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Conteúdo Abaixo do Painel ── */}
        <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pt-5 sm:px-6 lg:px-8">
          {/* Busca Minimalista */}
          <div className="relative w-full max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar título, tema ou ramo jurídico..."
              aria-label="Buscar obras jurídicas"
              className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-zinc-900/90 pl-10 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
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

          {categoriaExpandida && (
            <div className="flex items-center justify-between rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5">
              <span className="text-xs font-semibold text-violet-200">
                Categoria: {categoriaExpandida}
              </span>
              <button
                type="button"
                onClick={() => setCategoriaExpandida(null)}
                className="text-xs font-semibold text-violet-300 hover:text-white"
              >
                Voltar aos carrosséis
              </button>
            </div>
          )}

          {/* Carrosséis por Categoria ou Grid Filtrado */}
          {isLoading ? (
            <div className="space-y-6">
              {[0, 1].map((row) => (
                <div key={row} className="space-y-3">
                  <div className="h-5 w-48 animate-pulse rounded bg-zinc-800" />
                  <div className="flex gap-3 overflow-hidden">
                    {[0, 1, 2].map((card) => (
                      <div
                        key={card}
                        className="h-[148px] w-[86%] shrink-0 animate-pulse rounded-2xl bg-zinc-900/80 sm:w-[48%] lg:w-[32%]"
                      />
                    ))}
                  </div>
                </div>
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
                Ajuste o filtro de streaming, tipo ou termo de busca.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-[48px] items-center rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Limpar filtros
              </button>
            </div>
          ) : isListMode ? (
            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
              {filtrados.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setSelecionado(item);
                  }}
                  className="group flex h-[104px] w-full items-center gap-3.5 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/90 px-3 py-2.5 text-left transition-colors hover:border-violet-500/50 hover:bg-zinc-900/90 focus:outline-none focus:ring-2 focus:ring-violet-500 active:scale-[0.99]"
                >
                  <div className="relative h-[84px] w-[58px] shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                    {item.poster_url ? (
                      <img
                        src={cdnImg(item.poster_url, 240)}
                        alt={`Pôster de ${item.titulo}`}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950">
                        <Clapperboard className="h-5 w-5 text-zinc-600" />
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="truncate font-semibold uppercase tracking-wider text-violet-300">
                        {item.categoria_juridica}
                      </span>
                      <span className="shrink-0 text-zinc-600">•</span>
                      <span className="shrink-0">
                        {TIPO_LABEL[item.tipo]}
                        {item.ano ? ` · ${item.ano}` : ''}
                      </span>
                      {item.nota_critica !== null && (
                        <>
                          <span className="shrink-0 text-zinc-600">•</span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-amber-300">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {item.nota_critica.toFixed(1)}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="line-clamp-1 text-sm font-semibold text-white sm:text-[15px]">
                      {item.titulo}
                    </h3>

                    <p className="line-clamp-1 text-xs text-zinc-400">
                      {item.relevancia_juridica || item.sinopse || 'Ver detalhes da obra'}
                    </p>
                  </div>

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition-colors group-hover:border-violet-500/40 group-hover:bg-violet-500/20 group-hover:text-white">
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-7">
              {gruposPorCategoria.map(([categoria, items]) => {
                const theme = CATEGORY_THEMES[categoria] ?? DEFAULT_CATEGORY_THEME;
                return (
                  <TematicaCarrossel
                    key={categoria}
                    title={theme.shortTitle || categoria}
                    subtitle={theme.subtitle}
                    gradient={theme.gradient}
                    accentColor={theme.accentColor}
                    items={items}
                    onSelect={(item) => setSelecionado(item)}
                    onVerTodos={() => setCategoriaExpandida(categoria)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Visualização em Tela Cheia de Detalhes */}
      {selecionado && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selecionado.titulo}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0D0D0D] text-white"
        >
          {/* Cabeçalho Flutuante com Botão de Fechar Responsivo */}
          <div className="sticky top-0 z-30 flex items-center justify-between px-4 pb-3 pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] sm:px-6 bg-gradient-to-b from-black/85 via-black/50 to-transparent pointer-events-none">
            <button
              type="button"
              onClick={() => {
                haptic.light();
                setSelecionado(null);
              }}
              aria-label="Voltar"
              className="pointer-events-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white shadow-lg backdrop-blur-md transition-colors hover:bg-black/85 active:scale-95 sm:h-[52px] sm:w-[52px]"
            >
              <ArrowLeft className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.4} />
            </button>

            <button
              type="button"
              onClick={() => {
                haptic.light();
                setSelecionado(null);
              }}
              aria-label="Fechar detalhes"
              className="pointer-events-auto inline-flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-full border border-white/15 bg-black/65 px-4 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition-colors hover:bg-black/85 active:scale-95 sm:h-[52px]"
            >
              <X className="h-5 w-5" strokeWidth={2.4} />
              <span className="hidden sm:inline">Fechar</span>
            </button>
          </div>

          <div className="mx-auto w-full max-w-4xl -mt-16 pb-[calc(3rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]">
            {/* Hero Backdrop */}
            <div className="relative h-64 w-full overflow-hidden bg-zinc-900 sm:h-80 md:h-96 sm:rounded-b-3xl">
              {(selecionado.backdrop_url || selecionado.poster_url) ? (
                <img
                  src={cdnImg(selecionado.backdrop_url || selecionado.poster_url || '', 960)}
                  alt={selecionado.titulo}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-950 to-zinc-950">
                  <Clapperboard className="h-16 w-16 text-white/20" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-[#0D0D0D]/55 to-black/30" />
            </div>

            <div className="relative z-10 -mt-16 space-y-6 px-4 sm:px-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                {selecionado.poster_url && (
                  <img
                    src={cdnImg(selecionado.poster_url, 320)}
                    alt={`Pôster de ${selecionado.titulo}`}
                    decoding="async"
                    className="hidden h-44 w-30 shrink-0 rounded-xl border border-white/15 object-cover shadow-2xl sm:block"
                  />
                )}
                <div className="flex-1">
                  <div className="mb-2.5 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-violet-500/25 px-2.5 py-1 text-xs font-semibold text-violet-300 border border-violet-500/30">
                      {selecionado.categoria_juridica}
                    </span>
                    <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200">
                      {TIPO_LABEL[selecionado.tipo]}
                    </span>
                    {selecionado.ano && (
                      <span className="text-xs text-zinc-300">{selecionado.ano}</span>
                    )}
                    {selecionado.duracao_min && (
                      <span className="text-xs text-zinc-300">{selecionado.duracao_min} min</span>
                    )}
                    {selecionado.nota_critica !== null && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {selecionado.nota_critica.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-white sm:text-3xl md:text-4xl">
                    {selecionado.titulo}
                  </h2>
                  {selecionado.titulo_original &&
                    selecionado.titulo_original !== selecionado.titulo && (
                      <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
                        Título original: {selecionado.titulo_original}
                      </p>
                    )}
                </div>
              </div>

              {selecionado.relevancia_juridica && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-4 w-4" />
                    Relevância Jurídica
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-100 sm:text-base">
                    {selecionado.relevancia_juridica}
                  </p>
                </div>
              )}

              {selecionado.sinopse && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Sinopse
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-200 sm:text-base">
                    {selecionado.sinopse}
                  </p>
                </div>
              )}

              {selecionado.generos && selecionado.generos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selecionado.generos.map((g) => (
                    <span
                      key={g}
                      className="rounded-full border border-white/10 bg-zinc-900 px-3.5 py-1 text-xs font-medium text-zinc-300"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Onde Assistir no Brasil
                </h3>
                {selecionado.sources_br && selecionado.sources_br.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                          className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-900/90 px-4 py-3 text-sm transition-colors hover:border-emerald-500/50 hover:bg-zinc-900"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {src.logo_url ? (
                              <img
                                src={src.logo_url}
                                alt={src.name}
                                loading="lazy"
                                decoding="async"
                                className="h-10 w-10 shrink-0 rounded-xl bg-white/10 object-contain p-0.5"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-xs font-bold text-emerald-300">
                                {src.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">{src.name}</p>
                              <p className="text-xs text-zinc-400">
                                {labelTipo}
                                {src.format ? ` • ${src.format}` : ''}
                                {src.price ? ` • R$ ${src.price.toFixed(2)}` : ''}
                              </p>
                            </div>
                          </div>
                          {href && <ExternalLink className="h-4 w-4 shrink-0 text-emerald-400" />}
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4 text-xs text-zinc-400">
                    Nenhuma plataforma brasileira indexada no momento para esta obra.
                  </p>
                )}
              </div>

              {selecionado.trailer_url && (
                <div className="pt-2">
                  <a
                    href={selecionado.trailer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-violet-500 sm:w-auto"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Assistir Trailer
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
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
        {mainView}
      </DesktopPageLayout>
    );
  }

  return mainView;
}
