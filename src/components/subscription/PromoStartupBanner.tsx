import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Crown, Infinity as InfinityIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSubscription } from '@/hooks/useSubscription';
import { useAuth } from '@/hooks/useAuth';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { haptic } from '@/lib/nativeHaptics';
import horusOwlAsset from '@/assets/horus/horus-owl.webp';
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

function TypewriterTextWithAudio({ text }: { text: string }) {
  const [out, setOut] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const audio = new Audio('/sounds/teclado.mp3');
    audio.loop = true;
    audio.volume = 0.35;

    const start = setTimeout(() => {
      audio.play().catch(() => {});
      const tick = () => {
        i++;
        setOut(text.slice(0, i));
        if (i < text.length) {
          timer = setTimeout(tick, 28);
        } else {
          audio.pause();
          setIsComplete(true);
        }
      };
      tick();
    }, 650);

    return () => {
      clearTimeout(start);
      clearTimeout(timer);
      audio.pause();
      audio.src = '';
    };
  }, [text]);

  return (
    <>
      {out}
      {!isComplete && (
        <span className="inline-block w-[2px] h-4 align-[-2px] ml-0.5 bg-neutral-900 animate-pulse" />
      )}
    </>
  );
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

interface PromoStartupBannerProps {
  /** Força exibição imediata (usado pelo simulador do Laboratório). */
  forceOpen?: boolean;
  /** Em modo preview, mantém acesso à rota de assinatura com ?preview=plans. */
  previewMode?: boolean;
  onClose?: () => void;
}

export function PromoStartupBanner({
  forceOpen = false,
  previewMode = false,
  onClose,
}: PromoStartupBannerProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isPremium, isTrial, isTrialExpired, loading: subLoading } = useSubscription();
  const [open, setOpen] = useState(forceOpen);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    if (subLoading) return;
    if (isPremium && !isTrial) return;

    try {
      if (window.sessionStorage.getItem('just_signed_up') === '1') return;

      // Se o teste de 3 dias já acabou, exibe o banner imediatamente ao entrar no app (1x por sessão)
      if (isTrialExpired) {
        if (window.sessionStorage.getItem('promo_trial_expired_shown_session') === '1') return;
        const timer = window.setTimeout(() => {
          try {
            window.sessionStorage.setItem('promo_trial_expired_shown_session', '1');
          } catch {}
          setOpen(true);
        }, 350);
        return () => clearTimeout(timer);
      }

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
  }, [forceOpen, subLoading, isPremium, isTrial, isTrialExpired]);

  const parcela3x = useMemo(
    () => parcelamento(3, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_VITALICIO_PROMOCIONAL),
    [],
  );

  const firstName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.user_metadata?.name?.split(' ')[0] ||
    '';

  const speechText = isTrialExpired
    ? firstName
      ? `${firstName}, seus 3 dias grátis acabaram e seu acesso foi limitado. Presente de Natal: Vitalício por ${brl(PRECO_VITALICIO_PROMOCIONAL)}!`
      : `Seus 3 dias grátis acabaram e seu acesso foi limitado. Presente de Natal: Vitalício por ${brl(PRECO_VITALICIO_PROMOCIONAL)}!`
    : firstName
      ? `Ei ${firstName}! Presente de Natal: o app todo vitalício por ${brl(PRECO_VITALICIO_PROMOCIONAL)}. Bora?`
      : `Ei! Presente de Natal: o app todo vitalício por ${brl(PRECO_VITALICIO_PROMOCIONAL)}. Bora?`;

  const beneficios = useMemo(
    () => [
      { icon: Crown, titulo: 'Acesso total ao aplicativo' },
      { icon: BookOpen, titulo: 'Vade Mecum, Aulas e 18.757 Questões' },
      { icon: InfinityIcon, titulo: 'Pagamento único • Para sempre' },
    ],
    [],
  );

  const handleClose = () => {
    haptic.light();
    setOpen(false);
    onClose?.();
  };

  const handleAcquire = () => {
    haptic.selection();
    setOpen(false);
    onClose?.();
    navigate(previewMode ? '/assinatura?preview=plans' : '/assinatura');
  };

  useEscapeKey(open, handleClose);
  useBodyScrollLock(open);

  if (typeof document === 'undefined' || !open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Promoção Vitalício de Natal"
      className="fixed inset-0 z-[9995] flex flex-col items-center justify-center bg-black/75 backdrop-blur-md px-5 py-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-sm pt-28">
        {/* Hórus mascote animado (estilo idêntico ao prompt de notificação) */}
        <motion.div
          initial={{ y: -160, rotate: -8, opacity: 0, scale: 0.8 }}
          animate={{
            y: [-160, 0, -14, 0],
            rotate: [-8, 2, -1, 0],
            scale: [0.8, 1.08, 0.98, 1],
            opacity: 1,
          }}
          transition={{ duration: 0.7, times: [0, 0.55, 0.8, 1], ease: ['easeIn', 'easeOut', 'easeOut', 'easeOut'] }}
          className="absolute top-3 -left-3 z-20 w-36 h-36 drop-shadow-[0_18px_20px_rgba(0,0,0,0.55)] pointer-events-none"
          style={{ willChange: 'transform, opacity' }}
        >
          <SantaHatMini className="absolute -top-2 left-7 w-12 h-10 -rotate-12 z-30 drop-shadow-md" />
          <img
            src={horusOwlAsset}
            alt="Hórus"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none"
          />
        </motion.div>

        {/* Balão de fala */}
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.6 }}
            className="absolute top-2 left-28 right-1 z-20 max-w-[235px] bg-white text-neutral-900 rounded-2xl px-3.5 py-2.5 shadow-xl border-2 border-neutral-900"
            style={{ transformOrigin: 'bottom left', willChange: 'transform, opacity' }}
            aria-live="polite"
          >
            <p className="text-[13.5px] font-semibold leading-snug">
              <TypewriterTextWithAudio text={speechText} />
            </p>
            <span
              className="absolute -bottom-2 left-6 w-0 h-0 pointer-events-none"
              style={{ borderLeft: '10px solid transparent', borderRight: '10px solid transparent', borderTop: '12px solid #171717' }}
            />
            <span
              className="absolute -bottom-[6px] left-[21px] w-0 h-0 pointer-events-none"
              style={{ borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderTop: '9px solid #ffffff' }}
            />
          </motion.div>
        </AnimatePresence>

        {/* Card Principal Minimalista */}
        <motion.div
          initial={{ y: 24, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative z-10 space-y-4 rounded-3xl border border-white/15 bg-card p-6 shadow-2xl shadow-black/40"
        >
          <div className="flex flex-col items-center text-center pt-1">
            <span className="mb-2 inline-flex items-center px-3 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[10px] font-black uppercase tracking-widest text-rose-400">
              Natal • -67% OFF
            </span>
            <div className="text-xs text-muted-foreground line-through font-medium">
              De {brl(PRECO_VITALICIO)}
            </div>
            <div className="font-display text-4xl font-black tracking-tight text-foreground leading-none mt-0.5">
              {brl(PRECO_VITALICIO_PROMOCIONAL)}
            </div>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              À vista no Pix ou <strong className="text-foreground">3x de {brl(parcela3x.parcela)}</strong>
            </p>
          </div>

          <ul className="space-y-2.5 pt-1">
            {beneficios.map(({ icon: Icon, titulo }) => (
              <li key={titulo} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted">
                  <Icon className="h-4 w-4 text-primary" />
                </span>
                <span className="text-sm font-semibold text-foreground">{titulo}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 pt-1">
            <Button className="w-full h-13 text-base font-bold cursor-pointer" size="lg" onClick={handleAcquire}>
              Adquirir agora
            </Button>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors text-center cursor-pointer"
            >
              Agora não
            </button>
          </div>
        </motion.div>
      </div>
    </div>,
    document.body,
  );
}

export default PromoStartupBanner;
