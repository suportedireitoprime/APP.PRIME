import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Sparkles, ArrowRight, X } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useSubscription } from '@/hooks/useSubscription';
import { haptic } from '@/lib/nativeHaptics';
import {
  PRECO_VITALICIO,
  PRECO_VITALICIO_PROMOCIONAL,
  MAX_PARCELAS_VITALICIO_PROMOCIONAL,
  parcelamento,
  brl,
} from '@/lib/precos';

export interface FreemiumUpgradeSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  limitHint?: string;
}

export function FreemiumUpgradeSheet({
  open,
  onClose,
  title = 'Recurso Exclusivo Prime',
  description,
  limitHint,
}: FreemiumUpgradeSheetProps) {
  const navigate = useNavigate();
  const { isTrialExpired } = useSubscription();

  const resolvedDescription =
    description ??
    (isTrialExpired
      ? 'Seu teste gratuito de 3 dias terminou e seu acesso foi limitado. Assine o Direito Prime para liberar todo o acervo sem restrições.'
      : 'Desbloqueie todo o acervo de aulas, livros, áudios, resumos e inteligência artificial sem limites.');

  const handleSubscribe = () => {
    haptic.selection();
    onClose();
    navigate('/assinatura');
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="bottom"
        className="rounded-t-3xl border-t border-white/10 bg-[#0D0D0F] p-0 text-white shadow-2xl [&>button]:hidden"
      >
        <div className="mx-auto max-w-md px-5 pt-3 pb-[calc(1.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]">
          {/* Handle bar + close */}
          <div className="relative flex items-center justify-center pb-4">
            <div className="h-1 w-10 rounded-full bg-white/20" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="absolute right-0 top-0 w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Ícone minimalista de Coroa */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-600/10 border border-amber-400/35 flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.18)]">
              <Crown className="w-7 h-7 text-amber-400" strokeWidth={2} />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/25 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                <Sparkles className="w-3 h-3" /> {isTrialExpired ? 'Teste de 3 Dias Encerrado' : 'Direito Prime'}
              </span>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
                {title}
              </h3>
              <p className="font-body text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-xs mx-auto">
                {resolvedDescription}
              </p>
            </div>

            {limitHint && (
              <div className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2 text-[11.5px] text-zinc-300">
                {limitHint}
              </div>
            )}

            {/* Oferta Promocional Vitalício R$ 49,90 */}
            <div className="w-full rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-center space-y-0.5">
              <div className="flex items-center justify-center gap-2">
                <span className="text-xs text-zinc-400 line-through font-semibold">
                  {brl(PRECO_VITALICIO)}
                </span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/40">
                  Natal -67% OFF
                </span>
              </div>
              <div className="text-2xl font-display font-black text-white leading-tight">
                {brl(PRECO_VITALICIO_PROMOCIONAL)}{' '}
                <span className="text-xs font-semibold text-emerald-400">vitalício</span>
              </div>
              <p className="text-[11px] text-zinc-300">
                À vista no Pix ou até 3x de {brl(parcelamento(3, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_VITALICIO_PROMOCIONAL).parcela)} no cartão
              </p>
            </div>

            <div className="w-full pt-1 space-y-2">
              <button
                type="button"
                onClick={handleSubscribe}
                className="w-full h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm tracking-wide uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-[0_6px_20px_rgba(16,185,129,0.28)] cursor-pointer"
              >
                <Crown className="w-4 h-4 stroke-[2.4]" />
                <span>Liberar Vitalício por {brl(PRECO_VITALICIO_PROMOCIONAL)}</span>
                <ArrowRight className="w-4 h-4 stroke-[2.4]" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full h-10 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Continuar no plano gratuito
              </button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Selo compacto de coroa dourada para cards bloqueados */
export function PremiumCrownBadge({ className = '' }: { className?: string }) {
  return (
    <span
      title="Exclusivo Prime"
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full bg-black/75 border border-amber-400/50 text-amber-400 shadow-md backdrop-blur-sm ${className}`}
    >
      <Crown className="w-3.5 h-3.5 fill-amber-400/30" strokeWidth={2.2} />
    </span>
  );
}
