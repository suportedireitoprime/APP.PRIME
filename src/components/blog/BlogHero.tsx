import React, { memo } from 'react';
import { ArrowLeft, BarChart3, ChevronRight, Flame, History } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';
import blogRomaCover from '@/assets/blog/blog-roma-antiga-cover.webp';
import BlogHeroWave from './BlogHeroWave';

interface BlogHeroProps {
  totalArtigos: number;
  totalFavoritos?: number;
  totalRecentes?: number;
  onBuscar?: () => void;
  onVoltar?: () => void;
  onRecentes?: () => void;
  onEmAlta?: () => void;
  onEstatistica?: () => void;
  onFavoritos?: () => void;
  onTrilhas?: () => void;
  categoriaAtual?: string;
}

export const BlogHero: React.FC<BlogHeroProps> = memo(function BlogHero({
  totalArtigos,
  totalFavoritos = 0,
  totalRecentes = 0,
  onBuscar,
  onVoltar,
  onRecentes,
  onEmAlta,
  onEstatistica,
  onFavoritos,
  onTrilhas,
  categoriaAtual,
}) {
  const navigate = useNavigate();

  const handleVoltar = () => {
    resetGlobalScroll();
    if (onVoltar) {
      onVoltar();
    } else {
      navigate('/');
    }
    requestAnimationFrame(() => resetGlobalScroll());
  };

  const heroTitulo1 = 'Artigos';
  const heroTitulo2 = 'Explicativos';

  return (
    <div className="relative mb-5">
      {/* Shell unificado com altura e proporção idênticas ao VadeMecumHero */}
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

        {/* Imagem de Capa Oficial: Roma Antiga com Céu Azul Claro Luminoso */}
        <img
          src={blogRomaCover}
          alt="Fórum de Roma Antiga sob céu azul límpido"
          aria-hidden="true"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-[center_28%] md:object-[center_22%] z-0 pointer-events-none transform-gpu will-change-transform"
        />

        {/* Onda 3D Hiper-Realista em Cetim Azul Celeste / Céu Claro */}
        <BlogHeroWave />

        {/* Cabeçalho Superior Transparente (Botão de Voltar) */}
        <header className="absolute top-0 right-0 left-0 z-20 pt-[calc(0.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] md:pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] lg:pt-[calc(1.25rem+var(--sai-top,env(safe-area-inset-top,0px)))] pointer-events-none">
          <div className="pointer-events-auto px-4 pb-2 pt-2 flex items-center">
            <button
              onClick={() => {
                haptic.selection();
                handleVoltar();
              }}
              aria-label="Voltar para o início"
              className="grid w-12 h-12 sm:w-[52px] sm:h-[52px] shrink-0 place-items-center rounded-full bg-black/40 border border-white/10 text-white backdrop-blur-md transition-all hover:bg-black/60 active:scale-95 cursor-pointer shadow-lg"
            >
              <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
            </button>
          </div>
        </header>

        {/* Conteúdo: Tipografia de Marca Minimalista alinhada ao VadeMecumHero */}
        <div className="relative z-10 pt-2 xs:pt-2.5 sm:pt-3 pb-4 flex flex-col justify-start min-h-[110px] xs:min-h-[120px] sm:min-h-[135px]">
          <div className="flex flex-col items-start text-left gap-1 z-10 relative ml-4 sm:ml-6 max-w-[285px]">
            {/* Espaçador calibrado para o botão de voltar */}
            <div className="h-[48px] xs:h-[54px] sm:h-[60px] mb-1 xs:mb-1.5 shrink-0 w-full" aria-hidden="true" />

            {/* Tipografia de Marca no Padrão Editorial Playfair Display */}
            <h1 className="tracking-tight leading-[1.02] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
              <span className="font-serif text-[26px] sm:text-[30px] font-medium text-white block">
                {heroTitulo1}
              </span>
              <span className="font-serif italic text-[26px] sm:text-[30px] font-semibold text-[#38bdf8] block drop-shadow-[0_2px_16px_rgba(56,189,248,0.85)] -mt-0.5">
                {heroTitulo2}
              </span>
            </h1>

            {/* Traço vertical azul celeste e slogan */}
            <div className="mt-2 flex items-start text-left gap-2">
              <div className="w-[3px] h-8 bg-gradient-to-b from-[#38bdf8] via-[#0ea5e9] to-[#0369a1] rounded-full shrink-0 mt-0.5 shadow-[0_0_12px_rgba(56,189,248,0.7)]" />
              <p className="font-serif italic text-white/95 text-[11px] sm:text-[12px] leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                Artigos com animação narrada.
                <br />
                Entenda cada lei na prática.
              </p>
            </div>
          </div>
        </div>

        {/* Barra Inferior Integrada no mesmo design do VadeMecumQuickActions */}
        <div className="relative z-10 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/60">
          {[
            {
              label: 'Recentes',
              icon: History,
              onClick: onRecentes,
              badge: totalRecentes,
            },
            {
              label: 'Em alta',
              icon: Flame,
              onClick: onEmAlta,
              badge: 0,
            },
            {
              label: 'Temas',
              icon: BarChart3,
              onClick: onEstatistica,
              badge: 0,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  haptic.selection();
                  item.onClick?.();
                }}
                aria-label={`Abrir ${item.label}`}
                className="group min-h-[52px] sm:min-h-[58px] py-3.5 sm:py-4 px-1.5 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-[13px] font-bold tracking-tight text-white/85 hover:text-white hover:bg-sky-600/25 active:bg-sky-600/35 transition-colors cursor-pointer min-w-0 touch-manipulation"
              >
                <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 text-sky-300" strokeWidth={2} />
                <span className="truncate">{item.label}</span>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-500 text-[10px] font-extrabold text-white leading-tight">
                    {item.badge}
                  </span>
                )}
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export default BlogHero;
