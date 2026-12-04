import { useState, useEffect, useMemo, useRef, startTransition } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Headphones,
  Check,
  CreditCard,
  Volume2,
  VolumeX,
  Snowflake,
} from 'lucide-react';

import { PageHeader } from '@/components/vademecum/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { useProfileSummary } from '@/hooks/useProfileSummary';
import { useGoBack } from '@/hooks/useGoBack';
import { toast } from 'sonner';
import { haptic } from '@/lib/nativeHaptics';
import { track } from '@/lib/analyticsEvents';

import PaywallImageStack from '@/components/planos/PaywallImageStack';
import greciaFilosofosFundo from '@/assets/grecia-filosofos-fundo.webp';
import { CheckoutModal } from '@/components/assinatura/CheckoutModal';
import {
  PRECO_VITALICIO,
  PRECO_VITALICIO_PROMOCIONAL,
  MAX_PARCELAS_VITALICIO_PROMOCIONAL,
  parcelamento,
  brl,
  type PlanoCheckout,
} from '@/lib/precos';
import { createChristmasAmbience } from '@/lib/christmasAudio';
import { getCycle5DaysCountdown } from '@/lib/subscriptionLayoutStore';

interface AssinaturaVitaliciaViewProps {
  onSuccess?: () => void;
  onVoltar?: () => void;
  /** Permite ao administrador/assinante visualizar a tela exatamente como um usuário comum sem redirecionar. */
  previewMode?: boolean;
}

/** Logo oficial do Pix (4 losangos simétricos em torno do eixo central) */
const PixLogo = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <g transform="rotate(45 12 12)">
      <rect x="4" y="4" width="6.6" height="6.6" rx="1.6" />
      <rect x="13.4" y="4" width="6.6" height="6.6" rx="1.6" />
      <rect x="4" y="13.4" width="6.6" height="6.6" rx="1.6" />
      <rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.6" />
    </g>
  </svg>
);

/** Gorro de Natal minimalista para o card */
const SantaHat = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 38C13 20 26 8 42 10C48 11 53 16 55 22C49 19 42 20 38 25C36 28 36 33 38 38H12Z"
      fill="#E11D48"
    />
    <path
      d="M42 10C48 11 53 16 55 22C50 20 45 20 41 23C43 17 43 13 42 10Z"
      fill="#BE123C"
    />
    <circle cx="55" cy="23" r="6" fill="#FFFFFF" />
    <rect x="7" y="36" width="38" height="11" rx="5.5" fill="#FFFFFF" />
  </svg>
);

export function AssinaturaVitaliciaView({ onSuccess, onVoltar, previewMode = false }: AssinaturaVitaliciaViewProps) {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { session } = useAuth();
  const [searchParams] = useSearchParams();

  const welcomeFlag = searchParams.get('welcome') === '1';
  const previewPlans = searchParams.get('preview') === 'plans' || searchParams.get('planos') === '1';
  const { refresh: refreshSubscription, isPremium, isTrial, loading: subLoading } = useSubscription({ pollOnMount: welcomeFlag });
  const { data: profileSummary } = useProfileSummary();

  const [checkoutPlan, setCheckoutPlan] = useState<PlanoCheckout | null>(null);
  const [paymentMode, setPaymentMode] = useState<'pix' | 'card'>('pix');
  const [soundMuted, setSoundMuted] = useState(false);
  const [countdown, setCountdown] = useState(getCycle5DaysCountdown());
  const snowflakes = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: `${(i * 9.7 + 4) % 96}%`,
        size: 10 + (i % 3) * 3,
        duration: 11 + (i % 4) * 3,
        delay: -(i * 1.4),
        opacity: 0.12 + (i % 2) * 0.05,
      })),
    [],
  );

  const parcela3x = useMemo(
    () => parcelamento(3, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_VITALICIO_PROMOCIONAL),
    [],
  );
  const descontoPct = Math.round((1 - PRECO_VITALICIO_PROMOCIONAL / PRECO_VITALICIO) * 100);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getCycle5DaysCountdown());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const ambienceRef = useRef<ReturnType<typeof createChristmasAmbience> | null>(null);

  useEffect(() => {
    const ambience = createChristmasAmbience();
    ambienceRef.current = ambience;
    return () => {
      ambience.stop();
      ambienceRef.current = null;
    };
  }, []);

  const toggleSound = () => {
    haptic.selection();
    setSoundMuted((prev) => {
      const next = !prev;
      ambienceRef.current?.setMuted(next);
      return next;
    });
  };

  const handleBack = () => {
    haptic.selection();
    if (onVoltar) {
      onVoltar();
    } else {
      goBack();
    }
  };

  const handleAssinarVitalicioClick = (overrideMode?: 'pix' | 'card') => {
    const mode = overrideMode ?? paymentMode;
    const selectedPlan: PlanoCheckout = mode === 'card' ? 'vitalicio_promocional' : 'vitalicio_promocional_pix';
    const metodo = mode === 'card' ? 'cartao' : 'pix';
    haptic.impact('heavy');

    if (!previewMode && isPremium && !isTrial) {
      toast.info('Você já é assinante — sua assinatura está ativa.');
      navigate('/planos/ativos', { replace: true });
      return;
    }

    if (!session) {
      try {
        sessionStorage.setItem('pending_checkout', selectedPlan);
      } catch {}
      toast.info('Faça login ou cadastre-se para assinar');
      navigate('/login', { state: { returnTo: '/assinatura?layout=vitalicio' } });
      return;
    }

    track('subscription_started', { plano: selectedPlan, metodo, source: 'vitalicio_49_promocional' });

    import('@/lib/appEvents')
      .then(({ appEvents }) => {
        appEvents.verPlano({ plano: selectedPlan as any });
        appEvents.assinaturaIniciada({ plano: selectedPlan as any, metodo });
      })
      .catch(() => {});

    startTransition(() => {
      setCheckoutPlan(selectedPlan);
    });
  };

  useEffect(() => {
    if (session && !isPremium) {
      try {
        const pending = sessionStorage.getItem('pending_checkout');
        if (pending) {
          sessionStorage.removeItem('pending_checkout');
          startTransition(() => {
            setCheckoutPlan(pending as any);
          });
        }
      } catch {}
    }
  }, [session, isPremium]);

  if (!previewMode && !subLoading && isPremium && !isTrial && !welcomeFlag && !previewPlans) {
    return <Navigate to="/planos/ativos" replace />;
  }

  return (
    <div className="min-h-dvh bg-[#0D0D0D] pb-[calc(4rem+var(--sai-bottom))] relative overflow-x-hidden text-white font-sans">
      <style>{`
        @keyframes dp-snow-fall {
          0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { transform: translate3d(18px, 105vh, 0) rotate(180deg); opacity: 0; }
        }
        .dp-snow-flake {
          animation-name: dp-snow-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .dp-snow-flake { animation: none !important; display: none !important; }
        }
      `}</style>
      {/* ── Fundo Escuro Puro (sem tom vermelho) ── */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-[#09090B]">
        <img
          src={greciaFilosofosFundo}
          alt="Fundo"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-top select-none pointer-events-none filter blur-[2px] brightness-[0.38] contrast-[1.05] saturate-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/70 to-[#09090B] pointer-events-none" />
      </div>

      <div className="relative z-10 flex flex-col w-full max-w-full overflow-x-hidden">
        {/* Checkout Modal Nativo */}
        <CheckoutModal
          open={!!checkoutPlan}
          onOpenChange={(v) => { if (!v) setCheckoutPlan(null); }}
          plan={checkoutPlan}
          userEmail={session?.user?.email || ''}
          userName={profileSummary?.nomeCompleto || profileSummary?.displayName || session?.user?.user_metadata?.full_name || ''}
          onSuccess={() => {
            refreshSubscription();
            if (onSuccess) onSuccess();
          }}
        />

        {/* Header Padrão */}
        <PageHeader
          onBack={handleBack}
          title=""
          rightAction={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundMuted ? 'Ativar música de Natal' : 'Silenciar música de Natal'}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 border border-white/15 text-zinc-200 hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
              >
                {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <Link
                to="/suporte-publico"
                className="inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all active:scale-[0.96] shrink-0 touch-manipulation shadow-md"
                style={{
                  background: 'hsl(0 0% 100% / 0.1)',
                  border: '1px solid hsl(0 0% 100% / 0.2)',
                  color: 'hsl(40 25% 97%)',
                }}
              >
                <Headphones className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                <span>Suporte</span>
              </Link>
            </div>
          }
        />

        <div className="w-full max-w-md mx-auto px-4 sm:px-6 pt-1 space-y-4 pb-[calc(4.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] relative">
          {/* Neve natalina sutil no fundo */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
            {snowflakes.map((flake) => (
              <Snowflake
                key={flake.id}
                aria-hidden="true"
                className="absolute top-0 text-white/60 dp-snow-flake"
                style={{
                  left: flake.left,
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  opacity: flake.opacity,
                  animationDuration: `${flake.duration}s`,
                  animationDelay: `${flake.delay}s`,
                }}
              />
            ))}
          </div>

          {/* Pilha de Imagens */}
          <PaywallImageStack />

          {/* ── CABEÇALHO MINIMALISTA DE NATAL ── */}
          <div className="space-y-1.5 text-center flex flex-col items-center relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/5 border border-white/15 text-zinc-300 text-[11px] font-medium">
              Especial de Natal •{' '}
              <strong className="text-white font-mono">
                {countdown.days}d {String(countdown.hours).padStart(2, '0')}h {String(countdown.minutes).padStart(2, '0')}m
              </strong>
            </span>

            <h1 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight">
              Acesso Vitalício
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 font-medium">
              Pague uma vez. Estude para sempre.
            </p>
          </div>

          {/* ── CARD PRINCIPAL MINIMALISTA COM GORRO DE NATAL ── */}
          <div className="w-full relative z-10 pt-2">
            {/* Gorro de Natal apoiado no canto superior esquerdo do card */}
            <SantaHat className="pointer-events-none absolute -top-4 -left-2 w-14 h-12 -rotate-12 z-20 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]" />

            <div className="relative w-full rounded-3xl border border-white/15 bg-[#121215]/95 backdrop-blur-xl shadow-2xl p-5 sm:p-6 space-y-4">
              {/* Preço Limpo */}
              <div className="flex items-end justify-between gap-2 pt-1">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-zinc-500 text-xs font-semibold line-through">
                      {brl(PRECO_VITALICIO)}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600/20 text-rose-400 border border-rose-500/30">
                      -{descontoPct}% OFF
                    </span>
                  </div>
                  <div className="font-display text-4xl font-black text-white tracking-tight leading-none">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-zinc-400 pb-1">
                  Pagamento único
                </span>
              </div>

              {/* 2 Opções Lado a Lado: Pix (verde) vs Cartão (até 3x) */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('pix');
                  }}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'pix'
                      ? 'border-emerald-500 bg-emerald-500/15 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <PixLogo className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400">
                      À vista
                    </span>
                  </div>
                  <div className="text-xs font-bold text-zinc-300">Pix</div>
                  <div className="text-lg font-display font-black text-white leading-tight">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('card');
                  }}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'card'
                      ? 'border-white/50 bg-white/10 shadow-[0_0_20px_rgba(255,255,255,0.08)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                    <span className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-bold text-zinc-400">
                      Até 3x
                    </span>
                  </div>
                  <div className="text-xs font-bold text-zinc-300">Cartão</div>
                  <div className="text-lg font-display font-black text-white leading-tight">
                    3x {brl(parcela3x.parcela)}
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* ── BOTÃO GARANTIR ACESSO VITALÍCIO (ANTES DOS TÓPICOS) ── */}
          <div className="w-full flex flex-col gap-2 relative z-10">
            <Button
              onClick={() => handleAssinarVitalicioClick()}
              className="btn-shine-loop relative overflow-hidden w-full h-[56px] rounded-2xl font-display text-base sm:text-[17px] font-black uppercase tracking-wider transition-all active:scale-[0.98] group bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_10px_30px_rgba(16,185,129,0.3)]"
            >
              <span className="flex items-center justify-center gap-2">
                <span>GARANTIR ACESSO VITALÍCIO</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </span>
            </Button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Liberação imediata • Zero mensalidade</span>
            </div>
          </div>

          {/* ── TÓPICOS MINIMALISTAS (APÓS O BOTÃO) ── */}
          <div className="w-full relative z-10 rounded-2xl border border-white/10 bg-[#121215]/75 p-4 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              O que você desbloqueia para sempre
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-200">
              {[
                'Vade Mecum atualizado + modo offline',
                'Áudioleis, videoaulas e questões comentadas',
                'IA Jurídica Hórus 24h + atualizações futuras',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={2.5} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
