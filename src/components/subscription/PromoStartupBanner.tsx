import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSubscription } from '@/hooks/useSubscription';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { haptic } from '@/lib/nativeHaptics';
import {
  PRECO_VITALICIO,
  PRECO_VITALICIO_PROMOCIONAL,
  MAX_PARCELAS_VITALICIO_PROMOCIONAL,
  parcelamento,
  brl,
} from '@/lib/precos';

const STORAGE_DATE_KEY = 'promo_natal_49_last_shown_date';

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface PromoStartupBannerProps {
  /** Força exibição imediata (usado pelo simulador do Laboratório). */
  forceOpen?: boolean;
  /** Em modo preview, mantém acesso à rota de assinatura com ?preview=plans. */
  previewMode?: boolean;
  onClose?: () => void;
}

const SantaHatMini = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 68 60" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 40C13 21 26 8 44 10C51 11 56 16 58 23C52 19 45 20 40 25C37 29 37 35 40 40H12Z"
      fill="#E11D48"
    />
    <path
      d="M44 10C51 11 56 16 58 23C53 20 47 21 43 24C45 18 45 13 44 10Z"
      fill="#9F1239"
    />
    <circle cx="57" cy="24" r="6.5" fill="#FFFFFF" />
    <rect x="6" y="37" width="40" height="12" rx="6" fill="#FFFFFF" />
  </svg>
);

export function PromoStartupBanner({
  forceOpen = false,
  previewMode = false,
  onClose,
}: PromoStartupBannerProps) {
  const navigate = useNavigate();
  const { isPremium, isTrial, loading: subLoading } = useSubscription();
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(forceOpen);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    if (subLoading) return;
    // Assinante ativo (não-trial) não vê banner promocional
    if (isPremium && !isTrial) return;

    try {
      if (window.sessionStorage.getItem('just_signed_up') === '1') return;
      const today = getTodayKey();
      const lastShown = window.localStorage.getItem(STORAGE_DATE_KEY);
      if (lastShown === today) return;

      const timer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(STORAGE_DATE_KEY, today);
        } catch {}
        setOpen(true);
      }, 650);

      return () => clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [forceOpen, subLoading, isPremium, isTrial]);

  const parcela3x = useMemo(
    () => parcelamento(3, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_VITALICIO_PROMOCIONAL),
    [],
  );
  const descontoPct = Math.round((1 - PRECO_VITALICIO_PROMOCIONAL / PRECO_VITALICIO) * 100);

  const handleClose = () => {
    haptic.selection();
    setOpen(false);
    onClose?.();
  };

  const handleAcquire = () => {
    haptic.impact('heavy');
    setOpen(false);
    onClose?.();
    navigate(previewMode ? '/assinatura?preview=plans' : '/assinatura');
  };

  useEscapeKey(open, handleClose);
  useBodyScrollLock(open);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Promoção Vitalício de Natal"
          className="fixed inset-0 z-[9995] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Fundo Fosco */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Banner Central */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-sm rounded-3xl border border-white/20 ring-1 ring-white/10 bg-gradient-to-b from-[#17171C] to-[#0E0E12] text-white shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_45px_rgba(16,185,129,0.14)] p-6 pt-7 space-y-5"
          >
            {/* Gorro de Natal */}
            <SantaHatMini className="pointer-events-none absolute -top-5 -left-2.5 w-14 h-12 -rotate-12 drop-shadow-[0_6px_14px_rgba(0,0,0,0.7)]" />

            {/* Botão Fechar */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Fechar promoção"
              className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Cabeçalho */}
            <div className="space-y-2 text-center pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-black uppercase tracking-widest">
                Especial de Natal • -{descontoPct}% OFF
              </span>

              <h2 className="font-display text-2xl font-black text-white leading-tight tracking-tight">
                Acesso Vitalício ao App
              </h2>

              <p className="text-xs text-zinc-400 font-medium">
                Pague uma única vez. Sem mensalidades.
              </p>
            </div>

            {/* Bloco de Preço */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center space-y-1">
              <div className="text-xs text-zinc-500 font-semibold line-through">
                De {brl(PRECO_VITALICIO)}
              </div>
              <div className="font-display text-4xl font-black text-white tracking-tight leading-none">
                {brl(PRECO_VITALICIO_PROMOCIONAL)}
              </div>
              <p className="text-xs font-semibold text-emerald-400 pt-0.5">
                à vista no Pix ou até 3x de {brl(parcela3x.parcela)} no cartão
              </p>
            </div>

            {/* Destaques curtos */}
            <ul className="space-y-1.5 text-xs text-zinc-200 px-1">
              {[
                'Acesso total ao app e Vade Mecum atualizado',
                'Aulas, videoaulas, flashcards, livros e 18.757 questões',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={2.5} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {/* CTA Principal */}
            <div className="space-y-2.5 pt-1">
              <Button
                onClick={handleAcquire}
                className="btn-shine-loop relative overflow-hidden w-full h-14 rounded-2xl font-display text-base font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_10px_30px_rgba(16,185,129,0.35)] active:scale-[0.98] transition-all group cursor-pointer"
              >
                <span className="flex items-center justify-center gap-2">
                  <span>ADQUIRIR</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Button>

              <div className="flex items-center justify-between text-[11px] text-zinc-500 px-1">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  Liberação imediata
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  className="text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  Agora não
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default PromoStartupBanner;
