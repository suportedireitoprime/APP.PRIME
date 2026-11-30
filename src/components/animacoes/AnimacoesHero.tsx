import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clapperboard, HelpCircle } from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';

interface AnimacoesHeroProps {
  total: number;
  vistas: number;
  interativasCount: number;
  conceituaisCount: number;
  onBack?: () => void;
}

export const AnimacoesHero: React.FC<AnimacoesHeroProps> = ({
  total,
  vistas,
  interativasCount,
  conceituaisCount,
  onBack,
}) => {
  const navigate = useNavigate();
  const pct = total > 0 ? Math.min(100, Math.round((vistas / total) * 100)) : 0;

  return (
    <div className="flex flex-col rounded-b-3xl overflow-hidden shadow-2xl">
      {/* Cabeçalho Nativo igual QuestoesHero */}
      <div className="bg-zinc-950 px-4 pb-4 pt-safe-header flex items-center justify-between border-b border-white/5">
        <button
          type="button"
          onClick={() => {
            try {
              haptic.selection();
            } catch {}
            resetGlobalScroll();
            if (onBack) onBack();
            else navigate('/');
          }}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:opacity-70 cursor-pointer"
          aria-label="Voltar para o início"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.4} />
        </button>
        <h1 className="font-display text-[18px] font-black uppercase tracking-widest text-white text-center flex-1 pr-11">
          ANIMAÇÕES
        </h1>
      </div>

      {/* Painel Principal igual QuestoesHero */}
      <section className="relative isolate overflow-hidden" aria-label="Painel Principal de Animações">
        <div className="absolute inset-0 bg-hero-panel -z-10" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.28),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(0,0,0,0.35),transparent_65%)]" />

        <Clapperboard
          className="absolute -right-4 -bottom-4 w-36 h-36 text-white/[0.12] pointer-events-none"
          strokeWidth={1.2}
        />

        {/* Conteúdo do Hero */}
        <div className="relative z-10 px-5 pt-5 pb-4">
          <div className="flex items-center gap-4">
            {/* Rosca de Progresso (% Vistas) */}
            <div className="relative flex shrink-0 items-center justify-center">
              <div className="w-[72px] h-[72px] rounded-2xl bg-white/10 border-2 border-white/20 flex flex-col items-center justify-center text-center shadow-lg backdrop-blur-sm relative">
                <svg width={56} height={56} className="-rotate-90">
                  <circle cx={28} cy={28} r={22} stroke="rgba(255,255,255,0.2)" strokeWidth={4.5} fill="none" />
                  <circle
                    cx={28}
                    cy={28}
                    r={22}
                    stroke="#fff"
                    strokeWidth={4.5}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={2 * Math.PI * 22}
                    strokeDashoffset={2 * Math.PI * 22 - (pct / 100) * (2 * Math.PI * 22)}
                    style={{ transition: 'stroke-dashoffset 600ms ease' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-sm font-black leading-none text-white">{pct}%</span>
                  <span className="mt-0.5 text-[7px] font-bold uppercase tracking-wider text-rose-200">
                    Vistas
                  </span>
                </div>
              </div>
            </div>

            {/* Textos */}
            <div className="flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-rose-200 backdrop-blur-sm border border-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                CASOS EM VÍDEO 🎬
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-black italic text-white tracking-wide mt-1 drop-shadow-sm leading-tight">
                ANIMAÇÕES <span className="font-light not-italic text-rose-200">JURÍDICAS</span>
              </h2>
              <p className="text-xs text-white/90 line-clamp-1 mt-0.5">
                Assista à história e resolva a questão ao final.
              </p>
            </div>
          </div>
        </div>

        {/* Barra Inferior com 3 Métricas igual QuestoesHero */}
        <div className="relative z-10 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/40 backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              navigate('/animacoes/lista/interativas');
            }}
            className="py-3 px-2 flex flex-col items-center justify-center text-center hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-200">
              <CheckCircle2 className="w-3 h-3" />
              Vistas
            </span>
            <span className="font-display text-base sm:text-lg font-black text-white leading-tight mt-0.5">
              {vistas}/{total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              haptic.selection();
              navigate('/animacoes/lista/interativas');
            }}
            className="py-3 px-2 flex flex-col items-center justify-center text-center hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-200">
              <HelpCircle className="w-3 h-3" />
              Interativas
            </span>
            <span className="font-display text-base sm:text-lg font-black text-white leading-tight mt-0.5">
              {interativasCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              haptic.selection();
              navigate('/animacoes/lista/conceituais');
            }}
            className="py-3 px-2 flex flex-col items-center justify-center text-center hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-200">
              <Clapperboard className="w-3 h-3" />
              Conceituais
            </span>
            <span className="font-display text-base sm:text-lg font-black text-white leading-tight mt-0.5">
              {conceituaisCount}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
};
