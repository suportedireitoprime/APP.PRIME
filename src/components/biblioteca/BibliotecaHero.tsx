import React, { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, HardDrive, BookOpen, Headphones } from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';
import { useTotalLivrosCount } from '@/hooks/useTotalLivrosCount';
import { AUDIOBOOKS_CATALOGO_META } from '@/data/audiobooksMeta';
import bibliotecaFilosofoCover from '@/assets/biblioteca-filosofo-cover.webp';
import BibliotecaHeroWave from './BibliotecaHeroWave';
import BibliotecaActionShortcuts from './BibliotecaActionShortcuts';

export type BibliotecaMode = 'livros' | 'audiobooks';

interface Props {
  onBuscar?: () => void;
  onAbrirCustomPdf?: () => void;
  onBack?: () => void;
  activeMode?: BibliotecaMode;
  onModeChange?: (mode: BibliotecaMode) => void;
  children?: React.ReactNode;
}

const BibliotecaHero: React.FC<Props> = ({
  onAbrirCustomPdf,
  onBack,
  activeMode = 'livros',
  onModeChange,
  children,
}) => {
  const navigate = useNavigate();
  const { data: totalCount = 2000, isLoading } = useTotalLivrosCount();

  return (
    <div className="flex flex-col">
      <div className="flex flex-col rounded-b-3xl overflow-hidden shadow-2xl">
        {/* ── Cabeçalho Nativo (mesma altura compacta do FlashcardsHero) ── */}
        <div className="bg-zinc-950 px-4 pb-3.5 pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] flex items-center justify-between gap-2 border-b border-white/5">
          <button
            type="button"
            onClick={() => {
              haptic.light();
              if (onBack) {
                onBack();
              } else {
                navigate('/');
              }
            }}
            aria-label="Voltar para o início"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:opacity-70 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.4} />
          </button>

          <h1 className="font-display text-[18px] font-black uppercase tracking-widest text-white text-center flex-1 truncate">
            BIBLIOTECA
          </h1>

          <button
            type="button"
            onClick={() => {
              haptic.selection();
              if (onAbrirCustomPdf) {
                onAbrirCustomPdf();
              } else {
                navigate('/modo-offline/livros');
              }
            }}
            aria-label="Meus PDFs e armazenamento offline"
            className="inline-flex items-center gap-1.5 h-11 px-3 rounded-full bg-white/10 text-white hover:bg-white/20 active:opacity-70 transition-colors cursor-pointer shrink-0 text-xs font-semibold"
          >
            <HardDrive className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span className="hidden xs:inline">Meus PDFs</span>
          </button>
        </div>

        {/* ── Painel Principal de Capa (proporção compacta igual ao FlashcardsHero) ── */}
        <section
          className="relative isolate overflow-hidden bg-[#050505]"
          aria-label="Painel Principal da Biblioteca"
        >
          <img
            src={bibliotecaFilosofoCover}
            alt="Biblioteca Jurídica"
            aria-hidden="true"
            width={960}
            height={420}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover object-[72%_35%] md:object-[center_35%] -z-10 pointer-events-none"
          />

          {/* Gradiente suave à esquerda para legibilidade + onda púrpura */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090512]/90 via-[#120824]/65 to-transparent -z-10" />
          <BibliotecaHeroWave />

          {/* Conteúdo Compacto (px-5 pt-5 pb-4 igual ao FlashcardsHero) */}
          <div className="relative z-10 px-5 pt-5 pb-4">
            <div className="flex flex-col items-start text-left max-w-[260px] sm:max-w-sm">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-purple-200 border border-purple-400/25">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
                ACERVO PERMANENTE
              </div>

              <h2 className="mt-1.5 tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                <span className="font-serif text-xl sm:text-2xl font-semibold text-white">
                  Biblioteca{' '}
                </span>
                <span className="font-serif italic text-xl sm:text-2xl font-bold text-[#D8B4FE]">
                  Jurídica
                </span>
              </h2>

              <div className="mt-1.5 flex items-center gap-2">
                <div className="w-[3px] h-5 bg-gradient-to-b from-[#C084FC] to-[#6D28D9] rounded-full shrink-0" />
                <p className="text-xs text-white/90 line-clamp-1 drop-shadow-sm">
                  +{isLoading ? '...' : totalCount} obras jurídicas disponíveis
                </p>
              </div>
            </div>
          </div>

          {/* Barra Inferior Integrada: Toggle Livros | Audiobooks */}
          {onModeChange && (
            <div className="relative z-10 grid grid-cols-2 divide-x divide-white/10 border-t border-white/10 bg-black/60">
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  onModeChange('livros');
                }}
                className={`py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeMode === 'livros'
                    ? 'bg-purple-600/30 text-white'
                    : 'text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>Livros</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  onModeChange('audiobooks');
                }}
                className={`py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeMode === 'audiobooks'
                    ? 'bg-purple-600/30 text-white'
                    : 'text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <Headphones className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>Audiobooks</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/15 text-white">
                  {AUDIOBOOKS_CATALOGO_META.length}
                </span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Atalhos Rápidos abaixo do painel */}
      {(activeMode === 'livros' || children) && (
        <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 pt-3 space-y-2">
          {activeMode === 'livros' && <BibliotecaActionShortcuts />}
          {children && <div className="w-full">{children}</div>}
        </div>
      )}
    </div>
  );
};

export default memo(BibliotecaHero);
