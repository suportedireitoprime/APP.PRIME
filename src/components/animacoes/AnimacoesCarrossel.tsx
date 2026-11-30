import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Heart,
  Play,
  Star,
} from 'lucide-react';
import type { AnimacaoHomeItem, AnimacaoTipo } from '@/data/animacoesTypes';
import { formatAnimacaoTitulo, formatAreaCurta } from '@/data/animacoesTypes';
import type { AnimacaoStats } from '@/hooks/useAnimacoesInteracoes';
import { useSubscription } from '@/hooks/useSubscription';
import { FreemiumUpgradeSheet, PremiumCrownBadge } from '@/components/subscription/FreemiumUpgradeSheet';
import { isItemLockedByIndex } from '@/lib/freemiumRules';
import { haptic } from '@/lib/nativeHaptics';

interface AnimacoesCarrosselProps {
  tipo: AnimacaoTipo;
  titulo: string;
  subtitulo: string;
  items: AnimacaoHomeItem[];
  statsMap: Record<string, AnimacaoStats>;
  onToggleFavorito: (slug: string) => void | Promise<void>;
  freeSlugs?: Set<string>;
}

export const AnimacoesCarrossel: React.FC<AnimacoesCarrosselProps> = ({
  tipo,
  titulo,
  subtitulo,
  items,
  statsMap,
  onToggleFavorito,
  freeSlugs,
}) => {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isPremium } = useSubscription();
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);

  const scrollByCards = (dir: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: dir * 440, behavior: 'smooth' });
  };

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      {/* Cabeçalho Minimalista */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-xl font-bold text-white tracking-tight truncate">
              {titulo}
            </h2>
            <span className="text-xs font-medium text-zinc-500 tabular-nums shrink-0">
              {items.length}
            </span>
          </div>
          <p className="text-xs text-zinc-400 truncate mt-0.5">{subtitulo}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label={`Rolar ${titulo} para esquerda`}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label={`Rolar ${titulo} para direita`}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              haptic.selection();
              navigate(`/animacoes/lista/${tipo}`);
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <span>Ver todos</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        </div>
      </div>

      {/* Carrossel Horizontal Limpo */}
      <div
        ref={scrollRef}
        className="flex items-start gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
      >
        {items.slice(0, 18).map((item, idx) => {
          const st = statsMap[item.slug];
          const cover = item.capaThumbR2Url || item.capaR2Url || '';
          const title = item.artigoRef?.trim() || formatAnimacaoTitulo(item.tituloHtml || item.titulo);
          const isLocked = freeSlugs ? (!isPremium && !freeSlugs.has(item.slug)) : isItemLockedByIndex(idx, 2, isPremium);
          const handleOpen = () => {
            if (isLocked) {
              haptic.impact('medium');
              setShowUpgradeSheet(true);
              return;
            }
            haptic.selection();
            navigate(`/animacoes/${item.slug}`);
          };
          return (
            <div
              key={item.slug}
              onClick={handleOpen}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpen();
                }
              }}
              className="group snap-start shrink-0 w-[144px] sm:w-[166px] flex flex-col gap-2 text-left cursor-pointer active:scale-[0.98] transition-transform"
            >
              {/* Capa minimalista sem poluição */}
              <div className="relative w-full aspect-[7/10] rounded-2xl overflow-hidden bg-[#141416] border border-white/10 group-hover:border-white/25 shadow-md shadow-black/40 transition-colors">
                {cover ? (
                  <img
                    src={cover}
                    alt={title}
                    loading={idx < 5 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Clapperboard className="w-7 h-7 text-zinc-600" />
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />

                {st?.visto && (
                  <span
                    title="Visto"
                    className="absolute top-2 left-2 w-6 h-6 rounded-full bg-emerald-500/90 text-zinc-950 flex items-center justify-center shadow"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onToggleFavorito(item.slug);
                  }}
                  aria-label={st?.favoritada ? 'Remover dos favoritos' : 'Favoritar'}
                  className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border transition-colors ${
                    st?.favoritada
                      ? 'bg-rose-500/90 border-rose-300/50 text-white'
                      : 'bg-black/45 border-white/15 text-white/75 hover:text-white'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${st?.favoritada ? 'fill-current' : ''}`} />
                </button>

                <div className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white/95 text-zinc-950 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                  <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                </div>
                {isLocked && (
                  <PremiumCrownBadge className="absolute top-2 left-2 z-10" />
                )}
              </div>

              {/* Texto minimalista abaixo da capa */}
              <div className="px-0.5 space-y-0.5">
                <h3 className="text-xs sm:text-[13px] font-semibold text-white leading-snug line-clamp-2 group-hover:text-sky-300 transition-colors">
                  {title}
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 truncate">
                  <span className="truncate">{item.categoria}</span>
                  {st?.media ? (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-400 font-medium shrink-0">
                        <Star className="w-3 h-3 fill-amber-400" />
                        {st.media.toFixed(1)}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <FreemiumUpgradeSheet
        open={showUpgradeSheet}
        onClose={() => setShowUpgradeSheet(false)}
        title="Animações Exclusivas Prime"
        description="No plano gratuito você tem acesso a 2 animações interativas e 2 conceituais. Assine o Direito Prime para liberar todas."
        limitHint="2 interativas e 2 conceituais liberadas no plano gratuito"
      />
    </section>
  );
};
