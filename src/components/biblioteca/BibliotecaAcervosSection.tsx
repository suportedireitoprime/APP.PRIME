import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Headphones,
  BookOpen,
  Scale,
  Compass,
  Trophy,
  Mic,
  Award,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/nativeHaptics';
import { directImg } from '@/lib/cdnImg';
import type { LivroNormalizado } from '@/lib/bibliotecaColecoes';
import HomeSectionHeader from '@/components/vademecum/home/sections/HomeSectionHeader';
import { DEMAIS_CATEGORIAS_CARROSSEL } from './bibliotecaCatalogConfig';
import bibliotecaCoverImg from '@/assets/biblioteca-cover.webp';

interface BibliotecaAcervosSectionProps {
  booksByColecao: Record<string, LivroNormalizado[]>;
  counts: Record<string, number>;
  onAbrirLivro: (livro: LivroNormalizado) => void;
}

const COMPACT_ACERVO_CARDS = [
  { id: 'fora-da-toga', label: 'Fora da Toga', Icon: Compass },
  { id: 'lideranca', label: 'Liderança', Icon: Trophy },
  { id: 'oratoria', label: 'Oratória', Icon: Mic },
  { id: 'oab', label: 'Exame OAB', Icon: Award },
] as const;

export const BibliotecaAcervosSection: React.FC<BibliotecaAcervosSectionProps> = memo(({
  booksByColecao,
  counts,
  onAbrirLivro,
}) => {
  const navigate = useNavigate();
  const livrosScrollerRef = useRef<HTMLDivElement>(null);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const isDraggingLivrosRef = useRef(false);
  const startXLivrosRef = useRef(0);
  const startScrollLeftLivrosRef = useRef(0);
  const hasMovedLivrosRef = useRef(false);

  const classicosConfig = useMemo(
    () => DEMAIS_CATEGORIAS_CARROSSEL.find((c) => c.id === 'classicos') || DEMAIS_CATEGORIAS_CARROSSEL[0],
    [],
  );

  const livrosClassicos = useMemo(
    () => booksByColecao['classicos'] || [],
    [booksByColecao],
  );

  const totalAreas = booksByColecao['areas']?.length || counts['areas'] || 0;
  const totalClassicos = livrosClassicos.length || counts['classicos'] || classicosConfig.defaultCount;

  const checkLivrosScroll = useCallback(() => {
    const el = livrosScrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 12);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 12);
  }, []);

  useEffect(() => {
    checkLivrosScroll();
  }, [livrosClassicos, checkLivrosScroll]);

  const handleScrollLivrosBy = useCallback((direction: 'left' | 'right') => {
    const el = livrosScrollerRef.current;
    if (!el) return;
    haptic.selection();
    const amount = Math.max(el.clientWidth * 0.72, 280);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  }, []);

  const handleLivrosMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = livrosScrollerRef.current;
    if (!el) return;
    isDraggingLivrosRef.current = true;
    startXLivrosRef.current = e.clientX;
    startScrollLeftLivrosRef.current = el.scrollLeft;
    hasMovedLivrosRef.current = false;
  }, []);

  const handleLivrosMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingLivrosRef.current) return;
    const el = livrosScrollerRef.current;
    if (!el) return;
    const dx = e.clientX - startXLivrosRef.current;
    if (Math.abs(dx) > 5) {
      hasMovedLivrosRef.current = true;
      el.scrollLeft = startScrollLeftLivrosRef.current - dx;
    }
  }, []);

  const handleLivrosMouseEnd = useCallback(() => {
    if (!isDraggingLivrosRef.current) return;
    isDraggingLivrosRef.current = false;
    setTimeout(() => {
      hasMovedLivrosRef.current = false;
    }, 100);
  }, []);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Grid 2 grandes + 4 pequenos (estilo LEGISLAÇÃO 360°) */}
      <section className="space-y-3.5">
        <HomeSectionHeader
          title="EXPLORAR ACERVOS"
          subtitle="Acesse as coleções jurídicas por área ou tema"
        />

        <div className="space-y-2.5 md:space-y-3">
          {/* 2 Cards Grandes: Áreas do Direito & Clássicos */}
          <div className="grid grid-cols-2 gap-2.5 md:gap-4">
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                navigate('/bibliotecas/areas');
              }}
              className="group relative flex flex-col justify-between min-h-[118px] sm:min-h-[124px] p-3.5 sm:p-4 rounded-2xl bg-card hover:bg-secondary/60 border border-border/60 transition-all duration-200 active:scale-[0.98] text-left cursor-pointer touch-manipulation"
            >
              <div className="flex items-start justify-between w-full">
                <BookOpen className="w-7 h-7 sm:w-[30px] sm:h-[30px] text-rose-400 shrink-0" strokeWidth={1.9} />
                <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
              <div className="pt-3">
                <p className="text-[14px] sm:text-[15px] font-bold text-foreground leading-tight">
                  Áreas do Direito
                </p>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 line-clamp-1">
                  {totalAreas > 0 ? `${totalAreas} obras por disciplina` : 'Livros por disciplina'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                haptic.selection();
                navigate('/bibliotecas/classicos');
              }}
              className="group relative flex flex-col justify-between min-h-[118px] sm:min-h-[124px] p-3.5 sm:p-4 rounded-2xl bg-card hover:bg-secondary/60 border border-border/60 transition-all duration-200 active:scale-[0.98] text-left cursor-pointer touch-manipulation"
            >
              <div className="flex items-start justify-between w-full">
                <Scale className="w-7 h-7 sm:w-[30px] sm:h-[30px] text-rose-400 shrink-0" strokeWidth={1.9} />
                <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
              <div className="pt-3">
                <p className="text-[14px] sm:text-[15px] font-bold text-foreground leading-tight">
                  Clássicos
                </p>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 line-clamp-1">
                  {totalClassicos} obras fundamentais
                </p>
              </div>
            </button>
          </div>

          {/* 4 Cards Pequenos */}
          <div className="grid grid-cols-2 gap-2.5 md:gap-4">
            {COMPACT_ACERVO_CARDS.map((card) => {
              const CardIcon = card.Icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    navigate(`/bibliotecas/${card.id}`);
                  }}
                  className="group flex items-center justify-between gap-2 min-h-[68px] sm:min-h-[72px] px-3.5 sm:px-4 py-3 rounded-2xl bg-card hover:bg-secondary/60 border border-border/60 transition-all duration-200 active:scale-[0.98] text-left cursor-pointer touch-manipulation"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CardIcon className="w-5 h-5 text-rose-400 shrink-0" strokeWidth={1.9} />
                    <span className="text-[13px] sm:text-sm font-bold text-foreground truncate">
                      {card.label}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Carrossel de Recomendações: somente Clássicos */}
      <section className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <HomeSectionHeader
            title="RECOMENDAÇÕES DE CLÁSSICOS"
            subtitle={classicosConfig.subtitle}
            actionLabel={`Ver acervo (${totalClassicos})`}
            onAction={() => {
              haptic.selection();
              navigate('/bibliotecas/classicos');
            }}
          />
          <div className="hidden sm:flex items-center gap-1 pt-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleScrollLivrosBy('left')}
              disabled={!canScrollLeft}
              className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center border transition-all cursor-pointer',
                canScrollLeft
                  ? 'bg-zinc-900 border-white/15 text-zinc-200 hover:text-white hover:bg-zinc-800 active:scale-95'
                  : 'bg-white/5 border-white/5 text-zinc-600 cursor-not-allowed opacity-40',
              )}
              aria-label="Voltar capas"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleScrollLivrosBy('right')}
              disabled={!canScrollRight}
              className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center border transition-all cursor-pointer',
                canScrollRight
                  ? 'bg-zinc-900 border-white/15 text-zinc-200 hover:text-white hover:bg-zinc-800 active:scale-95'
                  : 'bg-white/5 border-white/5 text-zinc-600 cursor-not-allowed opacity-40',
              )}
              aria-label="Avançar capas"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={livrosScrollerRef}
          onScroll={checkLivrosScroll}
          onMouseDown={handleLivrosMouseDown}
          onMouseMove={handleLivrosMouseMove}
          onMouseUp={handleLivrosMouseEnd}
          onMouseLeave={handleLivrosMouseEnd}
          className="-mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 flex gap-3 sm:gap-4 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-smooth touch-pan-x touch-pan-y pt-1 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden items-stretch cursor-grab active:cursor-grabbing select-none"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {livrosClassicos.length > 0 ? (
            livrosClassicos.slice(0, 30).map((livro, bookIdx) => {
              const coverUrl = livro.capa ? directImg(livro.capa, 320) : bibliotecaCoverImg;
              const hasAudio = Boolean(livro.audioResumoUrl);

              return (
                <div
                  key={`acervo-classicos-${livro.id}-${bookIdx}`}
                  onClick={() => {
                    if (hasMovedLivrosRef.current) return;
                    haptic.selection();
                    onAbrirLivro(livro);
                  }}
                  className="snap-start shrink-0 w-[134px] sm:w-[148px] flex flex-col text-left group cursor-pointer focus-visible:outline-none transform-gpu transition-all duration-200 active:scale-95 touch-pan-x touch-pan-y select-none"
                >
                  <div className="relative aspect-[3/4.2] w-full rounded-2xl overflow-hidden bg-zinc-950 ring-1 ring-white/10 group-hover:ring-white/30 transition-all duration-200 flex flex-col justify-end">
                    <img
                      src={coverUrl}
                      alt={livro.titulo}
                      loading={bookIdx < 6 ? 'eager' : 'lazy'}
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = bibliotecaCoverImg;
                      }}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 pointer-events-none"
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />

                    {hasAudio && (
                      <div className="absolute top-2 left-2 z-10 pointer-events-none">
                        <div className="px-1.5 py-0.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[9px] font-medium text-zinc-200 flex items-center gap-1">
                          <Headphones className="w-2.5 h-2.5" />
                          <span>Áudio</span>
                        </div>
                      </div>
                    )}

                    <div className="relative z-10 p-2.5 pt-6 text-left pointer-events-none">
                      <h4 className="font-sans font-semibold text-[12px] sm:text-[13px] text-white leading-tight line-clamp-2">
                        {livro.titulo}
                      </h4>
                      {livro.autor && (
                        <p className="text-[10px] text-zinc-400 truncate mt-0.5">{livro.autor}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            Array.from({ length: 5 }).map((_, sIdx) => (
              <div
                key={`skel-book-${sIdx}`}
                className="snap-start shrink-0 w-[134px] sm:w-[148px] aspect-[3/4.2] rounded-2xl bg-zinc-900/60 border border-white/5 animate-pulse"
              />
            ))
          )}

          {livrosClassicos.length > 0 && (
            <div
              onClick={() => {
                if (hasMovedLivrosRef.current) return;
                haptic.selection();
                navigate('/bibliotecas/classicos');
              }}
              className="snap-start shrink-0 w-[134px] sm:w-[148px] aspect-[3/4.2] rounded-2xl border border-dashed border-white/15 bg-zinc-900/50 hover:bg-zinc-900 flex flex-col items-center justify-center text-center p-3 cursor-pointer group active:scale-95 transition-all touch-pan-x touch-pan-y select-none"
            >
              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white group-hover:scale-110 transition-transform mb-2">
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-white">Ver todas ({livrosClassicos.length})</span>
              <span className="text-[10px] text-zinc-400 mt-0.5">Clássicos</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
});

BibliotecaAcervosSection.displayName = 'BibliotecaAcervosSection';
