import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, ChevronRight, Clapperboard, Star } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cdnImg, prefetchImages } from '@/lib/cdnImg';
import { haptic } from '@/lib/nativeHaptics';
import CarouselDots from '@/components/vademecum/home/carousel/CarouselDots';
import type { TematicaJuridicaItem } from '@/pages/ferramentas/TematicaJuridica';

const TIPO_LABEL: Record<TematicaJuridicaItem['tipo'], string> = {
  movie: 'Filme',
  tv_series: 'Série',
  documentary: 'Documentário',
};

export const FerramentasTematicaCarrossel = memo(function FerramentasTematicaCarrossel() {
  const navigate = useNavigate();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { data: items = [], isLoading } = useQuery({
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

  const featured = items.slice(0, 10);

  useEffect(() => {
    if (!featured.length) return;
    prefetchImages(
      featured.map((i) => i.poster_url).filter((u): u is string => Boolean(u)),
      240,
    );
  }, [featured]);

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

  return (
    <section className="space-y-3 pt-1">
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0 flex-1">
          <h2 className="mb-0.5 flex items-center gap-2 font-display text-[15px] font-bold uppercase tracking-wider text-white sm:text-[16px]">
            <span className="h-5 w-1 shrink-0 rounded-full bg-[#8B5CF6]" />
            <span className="truncate">Temática Jurídica</span>
          </h2>
          <p className="ml-3 truncate font-sans text-[11.5px] leading-snug text-white/60 sm:text-[12px]">
            Filmes, séries e documentários sobre Direito
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic.selection();
            navigate('/ferramentas/tematica-juridica');
          }}
          className="group mt-0.5 inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-3 py-1.5 text-[12px] font-semibold text-white/90 shadow-sm backdrop-blur-md transition-all hover:text-white active:scale-95"
        >
          <span>Ver todos</span>
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-[140px] w-[86%] shrink-0 animate-pulse rounded-2xl bg-zinc-900/80 sm:w-[48%]"
            />
          ))}
        </div>
      ) : featured.length === 0 ? null : (
        <>
          <div
            ref={scrollerRef}
            className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] sm:-mx-6 sm:px-6 md:gap-4 [&::-webkit-scrollbar]:hidden"
          >
            {featured.map((item, i) => {
              const isActive = i === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    navigate(`/ferramentas/tematica-juridica?id=${encodeURIComponent(item.id)}`);
                  }}
                  className="w-[86%] shrink-0 snap-center cursor-pointer text-left focus-visible:outline-none active:scale-[0.99] sm:w-[48%] md:w-[46%] lg:w-[32%]"
                >
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 55%, #1E1B4B 100%)',
                    }}
                    className={`relative flex h-[140px] w-full transform-gpu overflow-hidden rounded-2xl border border-white/15 shadow-md transition-all duration-300 will-change-transform ${
                      isActive ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-90'
                    }`}
                  >
                    <div className="relative z-[1] flex h-full w-[98px] shrink-0 items-center justify-center px-2">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Clapperboard className="h-7 w-7 text-white/25" />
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
                          className="relative z-[2] h-[118px] w-[80px] rounded-md bg-zinc-900 object-cover shadow-xl"
                        />
                      )}
                      {item.nota_critica !== null && (
                        <span className="absolute bottom-2 left-2.5 z-[3] inline-flex items-center gap-0.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                          {item.nota_critica.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <div className="relative z-[1] flex min-w-0 flex-1 flex-col justify-between px-3 py-3 pr-10">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                          {TIPO_LABEL[item.tipo]}
                        </span>
                        {item.ano && (
                          <span className="text-[11px] font-medium text-white/75">
                            {item.ano}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 font-display text-[14px] font-semibold leading-snug text-white drop-shadow-sm">
                        {item.titulo}
                      </p>

                      <p className="line-clamp-1 text-[11px] text-white/75">
                        {item.categoria_juridica}
                      </p>

                      <div className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-white/20 shadow-md backdrop-blur-md">
                        <ArrowUpRight className="h-3.5 w-3.5 text-white" strokeWidth={2.2} />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <CarouselDots total={featured.length} activeIndex={activeIndex} />
        </>
      )}
    </section>
  );
});
