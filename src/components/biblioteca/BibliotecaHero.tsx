import React, { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Flame, Bookmark, ChevronRight } from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';
import { useTotalLivrosCount } from '@/hooks/useTotalLivrosCount';
import bibliotecaFilosofoCover from '@/assets/biblioteca-filosofo-cover.webp';
import BibliotecaHeroWave from './BibliotecaHeroWave';
import { abrirAtalhoBiblioteca } from './BibliotecaBottomNav';

export type BibliotecaMode = 'livros' | 'audiobooks';

interface Props {
  onBuscar?: () => void;
  onAbrirCustomPdf?: () => void;
  onBack?: () => void;
  activeMode?: BibliotecaMode;
  onModeChange?: (mode: BibliotecaMode) => void;
  children?: React.ReactNode;
}

const COVER_SHORTCUTS = [
  { label: 'Leitura',   icon: BookOpen, action: () => abrirAtalhoBiblioteca('leitura') },
  { label: 'Em Alta',   icon: Flame,    action: () => abrirAtalhoBiblioteca('em-alta') },
  { label: 'Favoritos', icon: Bookmark, action: () => abrirAtalhoBiblioteca('favoritos') },
] as const;

const BibliotecaHero: React.FC<Props> = ({
  onBack,
  children,
}) => {
  const navigate = useNavigate();
  const { data: totalCount = 2000, isLoading } = useTotalLivrosCount();

  return (
    <div className="flex flex-col">
      {/* ── Painel Principal de Capa Full-Bleed (igual Mapas Mentais) ── */}
      <section
        className="relative isolate overflow-hidden rounded-b-[32px] shadow-2xl shadow-black/80 pt-[var(--sai-top,env(safe-area-inset-top,0px))] flex flex-col justify-between min-h-[255px] xs:min-h-[270px] sm:min-h-[290px] bg-[#090214]"
        aria-label="Painel Principal da Biblioteca"
      >
        {/* Blindagem de overscroll superior contra vazamento do fundo */}
        <div
          className="pointer-events-none absolute -top-[1200px] left-0 right-0 h-[1200px] -z-10"
          style={{ backgroundColor: '#090214' }}
          aria-hidden="true"
        />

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
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 -z-10" />
        <BibliotecaHeroWave />

        {/* Cabeçalho Superior Transparente sobre a Capa (Botão Voltar Padrão) */}
        <header className="relative z-20 px-3 xs:px-4 sm:px-6 pt-2.5 pb-1 flex items-center justify-between">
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
            className="grid w-11 h-11 xs:w-12 xs:h-12 shrink-0 place-items-center rounded-full bg-black/40 border border-white/10 text-white backdrop-blur-md transition-colors hover:bg-black/60 active:scale-95 cursor-pointer shadow-md"
          >
            <ArrowLeft className="w-5.5 h-5.5 xs:w-6 xs:h-6" strokeWidth={2.4} />
          </button>
        </header>

        {/* Conteúdo da Capa */}
        <div className="relative z-10 px-5 pt-2 pb-4 flex-1 flex flex-col justify-center">
          <div className="flex flex-col items-start text-left max-w-[260px] sm:max-w-sm">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-purple-200 border border-purple-400/25">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
              ACERVO PERMANENTE
            </div>

            <h1 className="mt-1.5 tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              <span className="font-serif text-2xl sm:text-[28px] font-semibold text-white">
                Biblioteca{' '}
              </span>
              <span className="font-serif italic text-2xl sm:text-[28px] font-bold text-[#D8B4FE]">
                Jurídica
              </span>
            </h1>

            <div className="mt-1.5 flex items-center gap-2">
              <div className="w-[3px] h-5 bg-gradient-to-b from-[#C084FC] to-[#6D28D9] rounded-full shrink-0" />
              <p className="text-xs text-white/90 line-clamp-1 drop-shadow-sm">
                +{isLoading ? '...' : totalCount} obras jurídicas disponíveis
              </p>
            </div>
          </div>
        </div>

        {/* Barra Inferior Integrada: Leitura | Em Alta | Favoritos */}
        <div className="relative z-10 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/60">
          {COVER_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  haptic.selection();
                  item.action();
                }}
                className="group min-h-[52px] sm:min-h-[58px] py-3.5 sm:py-4 px-2 sm:px-4 flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-[13px] font-bold tracking-tight text-white/85 hover:text-white hover:bg-purple-600/25 active:bg-purple-600/35 transition-colors cursor-pointer min-w-0 touch-manipulation"
              >
                <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 text-purple-300" strokeWidth={2} />
                <span className="truncate">{item.label}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all" />
              </button>
            );
          })}
        </div>
      </section>

      {children && (
        <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="w-full">{children}</div>
        </div>
      )}
    </div>
  );
};

export default memo(BibliotecaHero);
