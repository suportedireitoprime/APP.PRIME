import { useState, useEffect, useMemo, useRef, startTransition } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Headphones,
  CreditCard,
  Volume2,
  VolumeX,
  Snowflake,
  Crown,
  Scale,
  PlayCircle,
  CheckCircle2,
  Layers,
  BookOpen,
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

/** Gorro de Natal detalhado para o card */
const SantaHat = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 68 60" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 40C13 21 26 8 44 10C51 11 56 16 58 23C52 19 45 20 40 25C37 29 37 35 40 40H12Z"
      fill="#E11D48"
    />
    <path
      d="M44 10C51 11 56 16 58 23C53 20 47 21 43 24C45 18 45 13 44 10Z"
      fill="#9F1239"
    />
    <path
      d="M17 34C19 22 28 14 39 14"
      stroke="#FDA4AF"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.55"
    />
    <circle cx="57" cy="24" r="6.5" fill="#FFFFFF" />
    <circle cx="55.5" cy="22.5" r="2" fill="#F4F4F5" />
    <rect x="6" y="37" width="40" height="12" rx="6" fill="#FFFFFF" />
    <rect x="8" y="43" width="36" height="4" rx="2" fill="#E4E4E7" opacity="0.65" />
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
        @keyframes dp-hat-sway {
          0%, 100% { transform: translateY(0px) rotate(-14deg) scale(1); }
          50% { transform: translateY(-4px) rotate(-6deg) scale(1.04); }
        }
        .dp-santa-hat {
          transform-origin: 30% 80%;
          animation: dp-hat-sway 3.2s ease-in-out infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .dp-snow-flake { animation: none !important; display: none !important; }
          .dp-santa-hat { animation: none !important; }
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
            {/* Gorro de Natal animado apoiado no canto superior esquerdo do card */}
            <SantaHat className="pointer-events-none absolute -top-5 -left-2.5 w-16 h-14 z-20 dp-santa-hat drop-shadow-[0_8px_16px_rgba(0,0,0,0.75)]" />

            <div className="relative w-full rounded-3xl border border-white/25 ring-1 ring-white/10 bg-[#121215]/95 backdrop-blur-xl shadow-[0_20px_55px_rgba(0,0,0,0.85),0_0_35px_rgba(16,185,129,0.1)] p-5 sm:p-6 space-y-4 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />

              {/* Preço Limpo */}
              <div className="flex items-end justify-between gap-2 pt-1">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-zinc-500 text-xs font-semibold line-through">
                      {brl(PRECO_VITALICIO)}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/50">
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

              <div className="h-px bg-white/10" />

              {/* 2 Opções Lado a Lado com bolinha de seleção: Pix (verde) vs Cartão (até 3x) */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('pix');
                  }}
                  aria-pressed={paymentMode === 'pix'}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'pix'
                      ? 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                      : 'border-white/15 bg-white/[0.03] hover:border-emerald-500/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <PixLogo className="w-4 h-4" />
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                        paymentMode === 'pix'
                          ? 'border-emerald-400 bg-emerald-500'
                          : 'border-white/30 bg-transparent'
                      }`}
                    >
                      {paymentMode === 'pix' && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-zinc-200">Pix</span>
                    <span className="text-[10px] font-bold text-emerald-400">À vista</span>
                  </div>
                  <div className="text-lg font-display font-black text-white leading-tight mt-0.5">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('card');
                  }}
                  aria-pressed={paymentMode === 'card'}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'card'
                      ? 'border-white/80 bg-white/12 shadow-[0_0_24px_rgba(255,255,255,0.12)]'
                      : 'border-white/15 bg-white/[0.03] hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                    <span className="w-8 h-8 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                        paymentMode === 'card'
                          ? 'border-white bg-white'
                          : 'border-white/30 bg-transparent'
                      }`}
                    >
                      {paymentMode === 'card' && <span className="w-2 h-2 rounded-full bg-zinc-950" />}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-zinc-200">Cartão</span>
                    <span className="text-[10px] font-bold text-zinc-400">Até 3x</span>
                  </div>
                  <div className="text-lg font-display font-black text-white leading-tight mt-0.5">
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

          {/* ── TÓPICOS DE DESBLOQUEIO (APÓS O BOTÃO) ── */}
          <div className="w-full relative z-10 rounded-3xl border border-white/15 bg-gradient-to-b from-[#16161B]/90 to-[#101014]/95 backdrop-blur-xl p-4 sm:p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-300">
                Tudo incluído no seu acesso
              </p>
              <span className="text-[10px] font-semibold text-emerald-400">
                Para sempre
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  icon: Crown,
                  title: 'Acesso total ao app',
                  sub: '25 módulos e +200 ferramentas',
                  highlight: true,
                },
                {
                  icon: Scale,
                  title: 'Vade Mecum atualizado',
                  sub: 'Leis, códigos e súmulas',
                },
                {
                  icon: PlayCircle,
                  title: 'Aulas e Videoaulas',
                  sub: 'Áudioleis e aulas completas',
                },
                {
                  icon: CheckCircle2,
                  title: '18.757 Questões',
                  sub: 'OAB e Concursos comentadas',
                },
                {
                  icon: Layers,
                  title: 'Flashcards e Mapas',
                  sub: 'Memorização rápida',
                },
                {
                  icon: BookOpen,
                  title: 'Livros e Biblioteca',
                  sub: '+200 obras e doutrinas',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className={`rounded-2xl border p-3 flex flex-col gap-1.5 transition-colors ${
                      feat.highlight
                        ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          feat.highlight
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-white/10 text-emerald-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={2.3} />
                      </span>
                      <span className="text-xs font-bold text-white leading-tight">
                        {feat.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 leading-snug">
                      {feat.sub}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
