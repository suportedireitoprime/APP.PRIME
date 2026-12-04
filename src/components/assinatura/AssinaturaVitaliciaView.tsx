import { useState, useEffect, useMemo, startTransition } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import {
  ShieldCheck,
  Infinity as InfinityIcon,
  Crown,
  ArrowRight,
  Headphones,
  Flame,
  Check,
  QrCode,
  CreditCard,
  Sparkles,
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
import laurel from '@/assets/landing-tribunal/laurel-leaf.webp';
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
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: `${(i * 7.3 + 4) % 98}%`,
        size: 10 + (i % 4) * 4,
        duration: 9 + (i % 5) * 2.5,
        delay: -(i * 1.1),
        opacity: 0.25 + (i % 3) * 0.15,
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
      {/* ── Fundo Imersivo Natalino com Vinheta Quente (Vermelho + Dourado + Pinheiro) ── */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-[#120909]">
        <img
          src={greciaFilosofosFundo}
          alt="Fundo Especial de Natal"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-top select-none pointer-events-none filter blur-[1.5px] brightness-[0.82] contrast-[1.08]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-rose-950/55 via-black/45 to-[#090d0a]/95 pointer-events-none" />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[340px] h-[340px] rounded-full bg-emerald-700/15 blur-3xl pointer-events-none" />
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

          {/* ── CHAMADA NATALINA PERSUASIVA DA PROMOÇÃO VITALÍCIA ── */}
          <div className="space-y-2 text-center flex flex-col items-center relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-rose-600/25 via-amber-500/20 to-emerald-600/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold shadow-sm">
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Especial de Natal • Encerra em{' '}
                <strong className="text-white font-mono font-bold">
                  {countdown.days}d {String(countdown.hours).padStart(2, '0')}h {String(countdown.minutes).padStart(2, '0')}m {String(countdown.seconds).padStart(2, '0')}s
                </strong>
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight uppercase tracking-tight">
              Seu Presente de Natal:{' '}
              <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-rose-400 bg-clip-text text-transparent">
                Acesso Vitalício
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-zinc-200/95 font-medium max-w-md mx-auto leading-relaxed">
              Pague uma única vez neste Natal e estude para sempre — menos que uma mensalidade:{' '}
              <strong className="text-amber-300">{brl(PRECO_VITALICIO_PROMOCIONAL)} à vista</strong> ou em até{' '}
              <strong className="text-white">3x de {brl(parcela3x.parcela)}</strong>.
            </p>
          </div>

          {/* ── CARD PRINCIPAL NATALINO + SELETOR DE PAGAMENTO ── */}
          <div className="w-full relative z-10">
            <div className="relative w-full rounded-3xl border-2 transition-all duration-300 text-left p-5 sm:p-6 overflow-hidden border-amber-400/50 bg-[#141112]/95 backdrop-blur-xl shadow-[0_0_40px_rgba(225,29,72,0.28)] ring-1 ring-rose-500/35 space-y-4">
              {/* Faixa luminosa natalina no topo */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-600 via-amber-400 to-emerald-500" />

              {/* Badge Superior */}
              <div className="absolute top-1 right-0 bg-gradient-to-r from-rose-600 to-amber-600 text-white font-black text-[9px] sm:text-[10px] px-3.5 py-1 rounded-bl-xl tracking-wider z-10 flex items-center gap-1 uppercase shadow-md">
                <Gift className="w-3 h-3" />
                PRESENTE DE NATAL • VITALÍCIO
              </div>

              {/* Título & Âncora de Preço */}
              <div className="space-y-1.5 relative z-10 pt-2">
                <div className="flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <h3 className="font-display font-black text-amber-300 text-sm sm:text-base uppercase tracking-wider">
                    Acesso Vitalício Completo
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 text-xs sm:text-sm font-semibold line-through">
                    De {brl(PRECO_VITALICIO)}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 uppercase tracking-wider">
                    -{descontoPct}% OFF DE NATAL
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-display text-4xl sm:text-[42px] font-black text-white tracking-tight whitespace-nowrap leading-none">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-zinc-300">
                    à vista no Pix ou 1x no cartão
                  </span>
                </div>
              </div>

              {/* 2 Opções de Pagamento (À Vista vs Parcelado 3x com juros Asaas) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative z-10">
                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('pix');
                  }}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'pix'
                      ? 'border-rose-500 bg-rose-500/15 shadow-[0_0_20px_rgba(225,29,72,0.2)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white">
                      <QrCode className="w-4 h-4 text-rose-400" />
                      À Vista (Pix)
                    </span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-600 text-white uppercase">
                      Sem juros
                    </span>
                  </div>
                  <div className="text-lg font-display font-black text-white">
                    {brl(PRECO_VITALICIO_PROMOCIONAL)}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Menor preço • Liberação na hora
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setPaymentMode('card');
                  }}
                  className={`flex flex-col justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    paymentMode === 'card'
                      ? 'border-rose-500 bg-rose-500/15 shadow-[0_0_20px_rgba(225,29,72,0.2)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white">
                      <CreditCard className="w-4 h-4 text-rose-400" />
                      Cartão em até 3x
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 uppercase">
                      Com juros Asaas
                    </span>
                  </div>
                  <div className="text-lg font-display font-black text-white">
                    3x de {brl(parcela3x.parcela)}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Ou 2x de {brl(parcela2x.parcela)} · Total {brl(parcela3x.total)}
                  </p>
                </button>
              </div>

              {/* Checklist de Benefícios do Vitalício */}
              <div className="pt-2 border-t border-white/10 space-y-2 relative z-10">
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                  O que você desbloqueia para sempre
                </p>
                <ul className="grid grid-cols-1 gap-1.5 text-xs text-zinc-200">
                  {[
                    'Vade Mecum completo, súmulas e leis atualizadas + modo offline',
                    'Áudioleis narradas, videoaulas, resumos e mapas mentais',
                    'Milhares de questões OAB e Concursos comentadas por IA',
                    'IA Jurídica Hórus 24h + todas as futuras atualizações do app',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-0.5 w-4 h-4 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-rose-400" strokeWidth={3} />
                      </span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Botão de Ação Primário Dinâmico + Atalho Alternativo */}
          <div className="w-full flex flex-col gap-2.5 pt-1 relative z-10">
            <Button
              onClick={() => handleAssinarVitalicioClick()}
              className="btn-shine-loop relative overflow-hidden w-full h-[58px] rounded-[20px] font-display text-[16px] sm:text-[18px] font-black uppercase tracking-wider transition-all active:scale-[0.98] group bg-rose-600 hover:bg-rose-500 text-white shadow-[0_12px_35px_rgba(225,29,72,0.5)] border border-rose-400/30"
            >
              <span className="flex items-center justify-center gap-2">
                <span>
                  {paymentMode === 'pix'
                    ? `GARANTIR VITALÍCIO POR ${brl(PRECO_VITALICIO_PROMOCIONAL)}`
                    : `PARCELAR EM ATÉ 3X (${brl(parcela3x.parcela)}/MÊS)`}
                </span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
              </span>
            </Button>

            <button
              type="button"
              onClick={() => handleAssinarVitalicioClick(paymentMode === 'pix' ? 'card' : 'pix')}
              className="text-xs font-semibold text-zinc-300 hover:text-white underline underline-offset-4 transition-colors py-1 cursor-pointer"
            >
              {paymentMode === 'pix'
                ? `Prefere parcelar? Pague em até 3x de ${brl(parcela3x.parcela)} no cartão`
                : `Prefere pagar à vista sem juros? Pague ${brl(PRECO_VITALICIO_PROMOCIONAL)} no Pix`}
            </button>

            <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-400 font-medium pt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-rose-500" />
                Liberação imediata
              </span>
              <span className="text-zinc-600">•</span>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-rose-500" />
                Checkout seguro Asaas
              </span>
              <span className="text-zinc-600">•</span>
              <span>Zero renovação</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
