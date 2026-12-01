// @ts-nocheck
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ScrollText, Heart, Radar, ListMusic, Feather, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getLeiCover, getLeiColor } from '@/lib/leiTheme';
import { haptic } from '@/lib/nativeHaptics';
import HeroAnimatedWave from '@/components/vademecum/home/HeroAnimatedWave';
import fallbackTrilhas from '@/data/lei-seca-trilhas.json';
import { LEIS_CATALOG } from '@/data/leisCatalog';

interface LeiHeroProps {
  isDesktop: boolean;
  selectedLeiId: string;
  tipo: string | undefined;
  leis: any[];
  selectedLeiNome: string;
  selectedLeiDescricao: string;
  config: { label: string; bg: string } | null;
  goBack: () => void;
  leiFavToggle: number;
  setLeiFavToggle: React.Dispatch<React.SetStateAction<number>>;
  selectedLeiEmenta: string | null;
  onOpenOverlay?: (panel: 'fav' | 'playlist' | 'anotacoes' | 'radar' | 'novidades') => void;
  favCount?: number;
  anotacoesCount?: number;
  radarCount?: number;
  novidadesCount?: number;
  playlistCount?: number;
  hideBackButton?: boolean;
  onOpenSobre?: () => void;
}

const LeiHero: React.FC<LeiHeroProps> = ({
  isDesktop,
  selectedLeiId,
  tipo,
  leis,
  selectedLeiNome,
  selectedLeiDescricao,
  config,
  goBack,
  leiFavToggle,
  setLeiFavToggle,
  selectedLeiEmenta,
  onOpenOverlay,
  favCount = 0,
  anotacoesCount = 0,
  radarCount = 0,
  novidadesCount = 0,
  playlistCount = 0,
  hideBackButton = false,
  onOpenSobre,
}) => {
  const navigate = useNavigate();
  const [showEmentaDialog, setShowEmentaDialog] = useState(false);

  const cover = getLeiCover(selectedLeiId, tipo);
  const leiColor = getLeiColor(selectedLeiId, tipo);

  const catalogItem = LEIS_CATALOG.find((l) => l.id === selectedLeiId);
  const trilhaDisponivel = fallbackTrilhas.find(
    (t) =>
      (catalogItem?.sigla && t.sigla.toLowerCase() === catalogItem.sigla.toLowerCase()) ||
      t.slug.toLowerCase() === selectedLeiId.toLowerCase(),
  );

  return (
    <>
      {/* Shell sólido com cantos inferiores arredondados — 100% mesma altura do VadeMecumHero */}
      <div
        className="bg-hero-panel relative overflow-hidden rounded-b-[28px] xs:rounded-b-[32px] sm:rounded-b-[36px] shadow-2xl shadow-black/60 pt-[var(--sai-top,env(safe-area-inset-top,0px))] flex flex-col justify-between z-20 min-h-[255px] xs:min-h-[270px] sm:min-h-[290px]"
        style={{
          transform: 'translateZ(0)',
          backgroundColor: '#050505',
        }}
      >
        {/* Blindagem de overscroll superior contra vazamento do fundo */}
        <div
          className="pointer-events-none absolute -top-[1200px] left-0 right-0 h-[1200px] z-0"
          style={{ backgroundColor: '#050505' }}
          aria-hidden="true"
        />

        {/* Imagem de Capa Temática à Direita */}
        <img
          src={cover}
          alt={`Capa — ${selectedLeiNome}`}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-right z-0 pointer-events-none"
        />

        {/* Onda Fluida e Animada em Cetim 3D na Cor do Tema da Lei (idêntica à do Vade Mecum) */}
        <HeroAnimatedWave themeColor={leiColor} />

        {/* Barra superior de navegação: Botão Voltar (absoluto como no VadeMecumHero) */}
        <header className="absolute top-0 right-0 left-0 z-20 pt-[calc(0.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] md:pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] lg:pt-[calc(1.25rem+var(--sai-top,env(safe-area-inset-top,0px)))] px-3.5 sm:px-5 pointer-events-none flex items-center justify-between">
          <div className="pointer-events-auto">
            {!hideBackButton && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Voltar"
                className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center bg-black/45 backdrop-blur-md border border-white/10 text-white shadow-xl transition-all hover:bg-black/60 active:opacity-70 cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2" />
        </header>

        {/* Conteúdo do Painel: Título e Identificação da Lei à Esquerda alinhado ao VadeMecumHero */}
        <div className="relative z-10 pt-2 xs:pt-2.5 sm:pt-3 pb-3 flex flex-col justify-start min-h-[110px] xs:min-h-[120px] sm:min-h-[135px] px-4 sm:px-6 lg:px-8">
          <div className="h-[48px] xs:h-[54px] sm:h-[60px] mb-1 xs:mb-1.5 shrink-0 w-full" aria-hidden="true" />
          <div className="max-w-[74%] sm:max-w-lg lg:max-w-2xl">
            <h1 className="font-display text-white text-base xs:text-lg sm:text-2xl md:text-3xl font-black uppercase tracking-tight leading-tight line-clamp-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {selectedLeiNome}
            </h1>

            {selectedLeiDescricao && (
              <p className="text-white/90 text-[11px] xs:text-xs sm:text-sm mt-1 leading-snug line-clamp-1 sm:line-clamp-2 font-medium drop-shadow">
                {selectedLeiDescricao}
              </p>
            )}

            {/* Traço de destaque da marca na cor temática da lei */}
            <div
              className="w-9 sm:w-10 h-1 rounded-full mt-1.5 sm:mt-2 transition-all duration-300"
              style={{
                backgroundColor: leiColor,
                boxShadow: `0 0 10px ${leiColor}99`,
              }}
            />
          </div>
        </div>

        {/* Barra Inferior Integrada 100% idêntica ao VadeMecumQuickActions */}
        <div className="relative z-10 grid grid-cols-4 divide-x divide-white/10 border-t border-white/10 bg-black/60">
          {[
            {
              key: 'favorito',
              label: 'Favorito',
              ariaLabel: 'Abrir Favoritos',
              icon: Heart,
              count: favCount,
              onClick: () => {
                haptic.selection();
                onOpenOverlay?.('fav');
              },
            },
            trilhaDisponivel
              ? {
                  key: 'licoes',
                  label: 'Lições',
                  ariaLabel: 'Abrir Lições',
                  icon: Feather,
                  count: 0,
                  onClick: () => {
                    haptic.selection();
                    navigate(`/lei-seca/${trilhaDisponivel.slug}`, { state: { returnToLei: selectedLeiId } });
                  },
                }
              : {
                  key: 'sobre',
                  label: 'Sobre',
                  ariaLabel: 'Sobre a lei',
                  icon: ScrollText,
                  count: 0,
                  onClick: () => {
                    haptic.selection();
                    if (onOpenSobre) {
                      onOpenSobre();
                    } else if (selectedLeiEmenta) {
                      setShowEmentaDialog(true);
                    }
                  },
                },
            {
              key: 'radar',
              label: 'Radar',
              ariaLabel: 'Abrir Radar',
              icon: Radar,
              count: radarCount,
              onClick: () => {
                haptic.selection();
                onOpenOverlay?.('radar');
              },
            },
            {
              key: 'playlist',
              label: 'Playlist',
              ariaLabel: 'Abrir Playlist',
              icon: ListMusic,
              count: playlistCount,
              onClick: () => {
                haptic.selection();
                onOpenOverlay?.('playlist');
              },
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-label={item.ariaLabel}
                className="group relative min-h-[52px] sm:min-h-[58px] py-3.5 sm:py-4 px-1.5 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-[13px] font-bold tracking-tight text-white/85 hover:text-white hover:bg-white/[0.06] active:bg-white/10 transition-colors cursor-pointer min-w-0 touch-manipulation"
              >
                {item.count > 0 && (
                  <span
                    className="absolute top-1 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[9px] font-bold leading-none flex items-center justify-center border border-[#050505] shadow z-20 pointer-events-none"
                    style={{ backgroundColor: leiColor }}
                  >
                    {item.count > 99 ? '99+' : item.count}
                  </span>
                )}
                <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" style={{ color: leiColor }} strokeWidth={2} />
                <span className="truncate">{item.label}</span>
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all" />
              </button>
            );
          })}
        </div>
      </div>

      <Dialog open={showEmentaDialog} onOpenChange={setShowEmentaDialog}>
        <DialogContent className="max-w-lg border-white/10 bg-gradient-to-b from-zinc-950/95 to-background/95 backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-white" style={{ color: leiColor }}>
              <ScrollText className="w-4 h-4" />
              Ementa
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm md:text-[15px] italic leading-relaxed text-zinc-200 whitespace-pre-line">
            {selectedLeiEmenta}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default LeiHero;
