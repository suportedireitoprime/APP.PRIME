import { memo, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, RotateCcw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FlashcardCard } from '@/lib/flashcardsQueries';
import { getAreaThemePalette } from '@/lib/areasDireitoIcons';
import { PremiumMarkdown } from '@/components/ui/PremiumMarkdown';
import remarkGfm from 'remark-gfm';
import { haptic } from '@/lib/nativeHaptics';
import { playFlipSound } from '@/lib/flipSound';
import { cn } from '@/lib/utils';

type Flashcard3DProps = {
  atual: FlashcardCard;
  idx: number;
  virado: boolean;
  onVirar: () => void;
  onResponder: (status: 'compreendido' | 'revisar', shakeCallback?: () => void) => void;
  exitDirection: 'left' | 'down';
  accent?: string;
  areaNome?: string | null;
};

function toSentence(s: string): string {
  const minors = new Set([
    'da', 'de', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas',
    'ao', 'à', 'às', 'por', 'para', 'com', 'sem', 'sob', 'ou',
  ]);
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((word, i) => (i === 0 || !minors.has(word) ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}

function cleanLabel(raw: string | null | undefined, fallback = ''): string {
  const base = raw?.trim() || fallback;
  if (!base) return '';
  const stripped = base.replace(/^\d+[\s.\-_–:]+\s*/, '').replace(/\s*[-–]\s*$/, '').trim();
  return toSentence(stripped || base);
}

/**
 * Flashcard 3D clássico de função única:
 * Frente com a Pergunta e Verso com a Resposta.
 */
const Flashcard3D = memo(function Flashcard3D({
  atual,
  idx,
  virado,
  onVirar,
  onResponder,
  exitDirection,
  accent = '#10b981',
  areaNome,
}: Flashcard3DProps) {
  const cardContainerRef = useRef<HTMLDivElement>(null);
  const [shaking, setShaking] = useState(false);

  const effectiveArea = atual.area || areaNome || 'Direito';
  const palette = useMemo(() => getAreaThemePalette(effectiveArea || accent), [effectiveArea, accent]);
  const cleanTema = useMemo(() => cleanLabel(atual.tema, effectiveArea), [atual.tema, effectiveArea]);
  const cleanSubtema = useMemo(() => cleanLabel(atual.subtema), [atual.subtema]);

  const handleFlip = () => {
    haptic.selection?.();
    playFlipSound();
    onVirar();
  };

  const handleResponder = (status: 'compreendido' | 'revisar') => {
    if (status === 'revisar') {
      setShaking(true);
      setTimeout(() => setShaking(false), 380);
    }
    onResponder(status);
  };

  const respostaLen = (atual.resposta || '').length;
  const respostaSizeClass =
    respostaLen < 40
      ? 'text-2xl sm:text-3xl prose-p:text-2xl sm:prose-p:text-3xl'
      : respostaLen < 80
        ? 'text-xl sm:text-2xl prose-p:text-xl sm:prose-p:text-2xl'
        : respostaLen < 150
          ? 'text-lg sm:text-xl prose-p:text-lg sm:prose-p:text-xl'
          : 'text-base sm:text-lg prose-p:text-base sm:prose-p:text-lg';

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={`${atual.id}-${idx}`}
          ref={cardContainerRef}
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{
            opacity: 1,
            scale: 1,
            y: 0,
            x: shaking ? [-6, 6, -4, 4, 0] : 0,
          }}
          exit={
            exitDirection === 'down'
              ? { opacity: 0, y: 36, scale: 0.96 }
              : { opacity: 0, x: -48, scale: 0.96 }
          }
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="w-full"
        >
          <div
            onClick={handleFlip}
            role="button"
            tabIndex={0}
            aria-label={virado ? 'Verso do flashcard: toque para voltar à pergunta' : 'Frente do flashcard: toque para ver a resposta'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleFlip();
              }
            }}
            className="relative w-full h-[380px] sm:h-[430px] cursor-pointer select-none [perspective:1200px]"
          >
            <div
              className={cn(
                'relative w-full h-full transition-transform duration-500 [transform-style:preserve-3d]',
                virado && '[transform:rotateY(180deg)]'
              )}
            >
              {/* FRENTE — PERGUNTA */}
              <div
                className="absolute inset-0 rounded-[32px] border border-white/15 p-5 sm:p-7 flex flex-col text-white [backface-visibility:hidden] [-webkit-backface-visibility:hidden] shadow-2xl overflow-hidden"
                style={{
                  background: palette.cardGradient || 'linear-gradient(145deg, #0f172a 0%, #1e293b 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wider uppercase bg-white/10 border border-white/15 text-white/95 backdrop-blur-md">
                    {effectiveArea}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/70 bg-black/20 px-2.5 py-1 rounded-full">
                    Pergunta
                  </span>
                </div>

                {(cleanTema || cleanSubtema) && (
                  <div className="mb-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-white/75">
                      <span className="truncate">{cleanTema}</span>
                      {cleanSubtema && cleanSubtema !== cleanTema && (
                        <>
                          <ChevronRight className="h-3 w-3 text-white/45 shrink-0" />
                          <span className="truncate text-white/90 font-semibold">{cleanSubtema}</span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 flex items-center justify-center text-center px-2 py-2 overflow-y-auto scrollbar-hide">
                  <div className="prose prose-invert max-w-none text-lg md:text-2xl leading-relaxed font-semibold text-zinc-100 prose-p:my-1 prose-strong:text-sky-300 w-full">
                    <PremiumMarkdown remarkPlugins={[remarkGfm]}>{atual.pergunta}</PremiumMarkdown>
                  </div>
                </div>

                <div className="mt-auto shrink-0 flex items-center justify-center gap-1.5 text-[11px] font-medium tracking-wide text-white/80 pt-2">
                  <RotateCcw className="h-3.5 w-3.5 text-white/75" />
                  <span>Toque ou aperte espaço para ver a resposta</span>
                </div>
              </div>

              {/* VERSO — RESPOSTA */}
              <div
                className="absolute inset-0 rounded-[32px] border border-zinc-800/90 p-5 sm:p-7 overflow-y-auto scrollbar-hide flex flex-col text-zinc-100 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] shadow-2xl backdrop-blur-xl bg-zinc-900/95"
                style={{
                  transform: 'rotateY(180deg)',
                  boxShadow:
                    '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 25px rgba(16, 185, 129, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  className="absolute top-0 left-8 right-8 h-[2px] opacity-80 blur-[1px] pointer-events-none"
                  style={{ background: 'linear-gradient(90deg, transparent 0%, #10b981 50%, transparent 100%)' }}
                />

                <div className="flex items-center justify-between mb-3 border-b border-zinc-800/80 pb-2 gap-2">
                  <p className="text-[11px] uppercase tracking-[0.2em] font-extrabold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Resposta</span>
                  </p>
                  <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest bg-zinc-800/80 px-2.5 py-1 rounded-full border border-zinc-700/60 truncate max-w-[55%]">
                    {cleanSubtema || cleanTema}
                  </span>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center py-2 overflow-y-auto scrollbar-hide">
                  <div
                    className={cn(
                      'prose prose-invert max-w-prose text-center flex-1 flex flex-col justify-center text-zinc-100 font-medium prose-strong:text-emerald-400 prose-ul:text-left prose-ul:mx-auto prose-li:my-1',
                      respostaSizeClass
                    )}
                  >
                    <PremiumMarkdown remarkPlugins={[remarkGfm]}>{atual.resposta}</PremiumMarkdown>
                  </div>
                </div>

                <div className="shrink-0 flex items-center justify-center gap-1.5 text-[11px] font-medium tracking-wide text-zinc-400/75 pt-2 pointer-events-none">
                  <RotateCcw className="h-3 w-3 text-zinc-400/60" />
                  <span>Toque no card para voltar à pergunta</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Botões de avaliação — só aparecem após virar o card */}
      <AnimatePresence>
        {virado && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="pt-3 pb-[calc(6.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] grid grid-cols-2 gap-3"
          >
            <Button
              className="h-14 sm:h-16 rounded-2xl text-base font-black gap-2 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white shadow-lg shadow-rose-950/40 active:scale-[0.98] transition-all border border-rose-400/30 cursor-pointer"
              onClick={() => handleResponder('revisar')}
            >
              <RotateCcw className="h-5 w-5 text-white" />
              <span>Revisar</span>
              <span className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white/20 text-white">
                1
              </span>
            </Button>
            <Button
              className="h-14 sm:h-16 rounded-2xl text-base font-black gap-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white shadow-lg shadow-emerald-950/40 active:scale-[0.98] transition-all border border-emerald-400/30 cursor-pointer"
              onClick={() => handleResponder('compreendido')}
            >
              <CheckCircle2 className="h-5 w-5 text-white" />
              <span>Compreendi</span>
              <span className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white/20 text-white">
                2
              </span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

export default Flashcard3D;
