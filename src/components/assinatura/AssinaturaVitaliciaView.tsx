import { useState, useEffect, useMemo, startTransition } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  Crown,
  ArrowRight,
  Headphones,
  Check,
  CreditCard,
  Lock,
  Gift,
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
import { getCycle5DaysCountdown } from '@/lib/subscriptionLayoutStore';

interface AssinaturaVitaliciaViewProps {
  onSuccess?: () => void;
  onVoltar?: () => void;
  /** Permite ao administrador/assinante visualizar a tela exatamente como um usuário comum sem redirecionar. */
  previewMode?: boolean;
}

const PixLogo = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.58 15.86a2.32 2.32 0 0 1-1.64-.68l-2.42-2.42a.74.74 0 0 0-1.04 0l-2.43 2.43a2.32 2.32 0 0 1-1.64.68h-.48l3.06 3.06a2.84 2.84 0 0 0 4.02 0l3.07-3.07h-.5Zm-9.17-7.72c.62 0 1.21.24 1.64.68l2.43 2.43a.74.74 0 0 0 1.04 0l2.42-2.42a2.32 2.32 0 0 1 1.64-.68h.5l-3.07-3.07a2.84 2.84 0 0 0-4.02 0L6.93 8.14h.48ZM4.46 9.99 2.83 11.62a2.84 2.84 0 0 0 0 4.02l1.63 1.63h1.95c.38 0 .74-.15 1.01-.42l2.43-2.43a1.74 1.74 0 0 1 2.46 0l2.42 2.42c.27.27.63.42 1.01.42h1.95l1.64-1.64a2.84 2.84 0 0 0 0-4.02l-1.64-1.64h-1.95c-.38 0-.74.15-1.01.42l-2.42 2.42a1.74 1.74 0 0 1-2.46 0L7.42 10.4a1.43 1.43 0 0 0-1.01-.41H4.46Z" />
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
  const [countdown, setCountdown] = useState(getCycle5DaysCountdown());
  const snowflakes = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: `${(i * 9.7 + 4) % 96}%`,
        size: 10 + (i % 3) * 3,
        duration: 11 + (i % 4) * 3,
        delay: -(i * 1.4),
        opacity: 0.14 + (i % 2) * 0.06,
      })),
    [],
  );

  const parcela2x = useMemo(
    () => parcelamento(2, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_VITALICIO_PROMOCIONAL),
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
      {/* ── Fundo Imersivo Natalino Limpo (Vermelho Escuro + Vinheta Elegante) ── */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-[#0B0B0D]">
        <img
          src={greciaFilosofosFundo}
          alt="Fundo Especial de Natal"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-top select-none pointer-events-none filter blur-[2px] brightness-[0.55] contrast-[1.08]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-[#180a0d]/80 to-[#0B0B0D] pointer-events-none" />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-[220px] rounded-full bg-rose-600/15 blur-3xl pointer-events-none" />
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
          }
        />

        <div className="w-full max-w-lg mx-auto px-4 sm:px-6 pt-1 space-y-4 pb-[calc(5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] relative">
          {/* Neve natalina leve (GPU-only, respeita prefers-reduced-motion) */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
            {snowflakes.map((flake) => (
              <Snowflake
                key={flake.id}
                aria-hidden="true"
                className="absolute top-0 text-amber-100/80 dp-snow-flake"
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

          {/* Pilha de Imagens de Doutrina e Obras */}
          <PaywallImageStack />

          {/* ── CHAMADA NATALINA LIMPA E PERSUASIVA ── */}
          <div className="space-y-2 text-center flex flex-col items-center relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-950/80 border border-rose-500/40 text-rose-200 text-[11px] font-bold shadow-sm">
              <Gift className="w-3.5 h-3.5 text-rose-400" />
              <span>
                Especial de Natal • Encerra em{' '}
                <strong className="text-white font-mono font-bold">
                  {countdown.days}d {String(countdown.hours).padStart(2, '0')}h {String(countdown.minutes).padStart(2, '0')}m {String(countdown.seconds).padStart(2, '0')}s
                </strong>
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight uppercase tracking-tight">
              Presente de Natal:{' '}
              <span className="text-rose-500">Acesso Vitalício</span>
            </h1>

            <p className="text-xs sm:text-sm text-zinc-300 font-medium max-w-md mx-auto leading-relaxed">
              Pague uma única vez e estude para sempre —{' '}
              <strong className="text-white">{brl(PRECO_VITALICIO_PROMOCIONAL)} à vista</strong> ou em até{' '}
              <strong className="text-white">3x de {brl(parcela3x.parcela)}</strong>.
            </p>
          </div>

          {/* ── CARD PRINCIPAL NATALINO ── */}
          <div className="w-full relative z-10">
            <div className="relative w-full rounded-3xl border border-rose-500/45 bg-[#121215]/95 backdrop-blur-xl shadow-[0_18px_45px_rgba(225,29,72,0.18)] p-5 sm:p-6 overflow-hidden space-y-4">
              {/* Badge Superior */}
              <div className="absolute top-0 right-0 bg-rose-600 text-white font-black text-[9px] sm:text-[10px] px-3.5 py-1 rounded-bl-xl tracking-wider z-10 flex items-center gap-1 uppercase shadow-md">
                <Gift className="w-3 h-3" />
                NATAL • VITALÍCIO
              </div>

              {/* Título & Âncora de Preço */}
              <div className="space-y-1.5 relative z-10 pt-1">
                <div className="flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <h3 className="font-display font-black text-amber-300 text-xs sm:text-sm uppercase tracking-wider">
                    Acesso Vitalício Completo
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 text-xs sm:text-sm font-semibold line-through">
                    De {brl(PRECO_VITALICIO)}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35 uppercase tracking-wider">
                    -{descontoPct}% OFF
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-display text-4xl sm:text-[44px] font-black text-white tracking-tight whitespace-nowrap leading-none">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-zinc-400">
                    à vista ou em até 3x
                  </span>
                </div>
              </div>

              {/* 2 Opções Lado a Lado: À Vista (Pix verde) vs Cartão (até 3x) */}
              <div className="grid grid-cols-2 gap-2.5 relative z-10">
                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('pix');
                  }}
                  className={`flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'pix'
                      ? 'border-emerald-500 bg-emerald-500/15 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                      : 'border-emerald-500/30 bg-emerald-500/[0.06] hover:border-emerald-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full mb-2">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <PixLogo className="w-4 h-4" />
                    </span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase whitespace-nowrap">
                      Sem juros
                    </span>
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                    À Vista · Pix
                  </div>
                  <div className="text-lg sm:text-xl font-display font-black text-white leading-tight mt-0.5">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-zinc-300/80 mt-0.5">
                    Liberação imediata
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('card');
                  }}
                  className={`flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'card'
                      ? 'border-rose-500 bg-rose-500/15 shadow-[0_0_24px_rgba(225,29,72,0.22)]'
                      : 'border-white/15 bg-white/[0.04] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full mb-2">
                    <span className="w-7 h-7 rounded-lg bg-white/10 text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 uppercase whitespace-nowrap">
                      Em até 3x
                    </span>
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-zinc-300">
                    Cartão
                  </div>
                  <div className="text-lg sm:text-xl font-display font-black text-white leading-tight mt-0.5">
                    3x {brl(parcela3x.parcela)}
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-zinc-400 mt-0.5">
                    Ou 2x de {brl(parcela2x.parcela)}
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* ── BOTÃO GARANTIR ACESSO VITALÍCIO (ANTES DOS TÓPICOS) ── */}
          <div className="w-full flex flex-col gap-2 relative z-10">
            <Button
              onClick={() => handleAssinarVitalicioClick()}
              className="btn-shine-loop relative overflow-hidden w-full h-[58px] rounded-[20px] font-display text-[16px] sm:text-[18px] font-black uppercase tracking-wider transition-all active:scale-[0.98] group bg-rose-600 hover:bg-rose-500 text-white shadow-[0_12px_35px_rgba(225,29,72,0.45)] border border-rose-400/30"
            >
              <span className="flex items-center justify-center gap-2">
                <span>GARANTIR ACESSO VITALÍCIO</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
              </span>
            </Button>

            <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-400 font-medium pt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Liberação imediata
              </span>
              <span className="text-zinc-600">•</span>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-zinc-400" />
                Pagamento seguro
              </span>
              <span className="text-zinc-600">•</span>
              <span>Zero mensalidade</span>
            </div>
          </div>

          {/* ── TÓPICOS: O QUE VOCÊ DESBLOQUEIA PARA SEMPRE (APÓS O BOTÃO) ── */}
          <div className="w-full relative z-10 rounded-2xl border border-white/10 bg-[#121215]/85 backdrop-blur-md p-4 sm:p-5 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-300">
              O que você desbloqueia para sempre
            </p>
            <ul className="grid grid-cols-1 gap-2 text-xs text-zinc-200">
              {[
                'Vade Mecum completo, súmulas e leis atualizadas + modo offline',
                'Áudioleis narradas, videoaulas, resumos e mapas mentais',
                'Milhares de questões OAB e Concursos comentadas por IA',
                'IA Jurídica Hórus 24h + todas as futuras atualizações do app',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-emerald-400" strokeWidth={3} />
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
