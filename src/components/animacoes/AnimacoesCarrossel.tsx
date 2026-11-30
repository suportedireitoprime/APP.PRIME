import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Heart,
  HelpCircle,
  Play,
  Star,
} from 'lucide-react';
import type { AnimacaoHomeItem, AnimacaoTipo } from '@/data/animacoesTypes';
import { formatAnimacaoTitulo, formatAreaCurta, getAreaBadgeStyle } from '@/data/animacoesTypes';
import type { AnimacaoStats } from '@/hooks/useAnimacoesInteracoes';
import { haptic } from '@/lib/nativeHaptics';

interface AnimacoesCarrosselProps {
  tipo: AnimacaoTipo;
  titulo: string;
  subtitulo: string;
  items: AnimacaoHomeItem[];
  statsMap: Record<string, AnimacaoStats>;
  onToggleFavorito: (slug: string) => void | Promise<void>;
}

export const AnimacoesCarrossel: React.FC<AnimacoesCarrosselProps> = ({
  tipo,
  titulo,
  subtitulo,
  items,
  statsMap,
  onToggleFavorito,
}) => {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);

  const isInterativa = tipo === 'interativas';

  const scrollByCards = (dir: -1 | 1) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir * 440, behavior: 'smooth' });
  };

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      {/* Cabeçalho da Seção + Botão Ver Todos */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest border ${
                isInterativa
                  ? 'bg-red-500/15 border-red-400/30 text-red-300'
                  : 'bg-sky-500/15 border-sky-400/30 text-sky-300'
              }`}
            >
              {isInterativa ? (
                <HelpCircle className="w-3 h-3 text-red-400" />
              ) : (
                <Clapperboard className="w-3 h-3 text-sky-400" />
              )}
              <span>{items.length} casos</span>
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
            {titulo}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 truncate">{subtitulo}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label={`Rolar ${titulo} para esquerda`}
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label={`Rolar ${titulo} para direita`}
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 transition-colors cursor-pointer"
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
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-bold text-white flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <span>Ver todos</span>
            <ChevronRight className="w-4 h-4 text-zinc-300" />
          </button>
        </div>
      </div>

      {/* Carrossel Horizontal */}
      <div
        ref={scrollRef}
        className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {items.slice(0, 18).map((item, idx) => {
          const st = statsMap[item.slug];
          const cover = item.capaThumbR2Url || item.capaR2Url || '';
          return (
            <div
              key={item.slug}
              onClick={() => {
                haptic.selection();
                navigate(`/animacoes/${item.slug}`);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(`/animacoes/${item.slug}`);
                }
              }}
              className="group snap-start shrink-0 w-[164px] sm:w-[186px] flex flex-col rounded-2xl bg-zinc-900/95 hover:bg-zinc-800/95 border border-zinc-800 hover:border-zinc-600 overflow-hidden cursor-pointer transition-all duration-200 active:scale-[0.98] shadow-lg shadow-black/40"
            >
              {/* Capa vertical */}
              <div className="relative w-full aspect-[7/10] bg-zinc-950 overflow-hidden">
                {cover ? (
                  <img
                    src={cover}
                    alt={formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                    loading={idx < 5 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Clapperboard className="w-8 h-8 text-red-500/70" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 pointer-events-none" />

                {/* Top badges: Visto + Favoritar */}
                <div className="absolute top-2 inset-x-2 flex items-start justify-between gap-1">
                  {st?.visto ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/90 text-[10px] font-extrabold uppercase tracking-wider text-zinc-950 shadow">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Visto</span>
                    </span>
                  ) : isInterativa ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600/90 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                      Questão OAB
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-600/90 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                      Conceitual
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleFavorito(item.slug);
                    }}
                    aria-label={st?.favoritada ? 'Remover dos favoritos' : 'Favoritar'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition-colors ${
                      st?.favoritada
                        ? 'bg-rose-500/90 border-rose-300/60 text-white'
                        : 'bg-black/50 border-white/20 text-white/80 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${st?.favoritada ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Botão Play central sutil */}
                <div className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play className="w-4 h-4 ml-0.5 fill-current" />
                </div>

                {/* Área */}
                <div className="absolute bottom-2.5 left-2.5 max-w-[115px]">
                  <span
                    style={getAreaBadgeStyle(item.categoria)}
                    className="inline-block px-2 py-0.5 rounded-md border text-[9px] font-bold uppercase tracking-wider truncate max-w-full"
                  >
                    {formatAreaCurta(item.categoria)}
                  </span>
                </div>
              </div>

              {/* Título & Meta */}
              <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                <h3 className="text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                  {formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                </h3>
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1 text-amber-400 font-semibold">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>{st?.media ? st.media.toFixed(1) : 'Novo'}</span>
                  </span>
                  {item.exameRef && (
                    <span className="text-[10px] text-zinc-500 truncate max-w-[90px]">
                      {item.exameRef}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
