import React, { useState, useEffect, useMemo, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ArrowRight, Lock, Crown } from 'lucide-react';
import { useSubscription, calcTrial } from '@/hooks/useSubscription';
import { useAuth } from '@/hooks/useAuth';
import { haptic } from '@/lib/nativeHaptics';
import { HeroAnimatedWave } from '@/components/vademecum/home/HeroAnimatedWave';

interface HomeTrialCardProps {
  variant?: 'card' | 'bar';
}

export const HomeTrialCard = memo(function HomeTrialCard({ variant = 'card' }: HomeTrialCardProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const sub = useSubscription();

  // Assinante pago real ativo não precisa ver o card de trial
  const isPaidSubscriber =
    Boolean(sub.isAdminOverride) ||
    Boolean(sub.isPremium && !sub.isTrial) ||
    sub.plano === 'vitalicio';

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (isPaidSubscriber) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isPaidSubscriber]);

  const trialInfo = useMemo(() => {
    if (isPaidSubscriber) {
      return { inTrial: false, trialExpired: false, trialExpiresAt: null, trialRemainingMs: 0 };
    }
    let dateStr = user?.created_at || sub.startedAt;
    const userTrialKey = user ? `direitoprime:trial_started:${user.id}` : 'direitoprime:trial_started:guest';
    if (!dateStr && typeof localStorage !== 'undefined' && user?.id) {
      dateStr = localStorage.getItem(`direitoprime:user_created_at:${user.id}`);
    }
    if (!dateStr && typeof localStorage !== 'undefined') {
      dateStr = localStorage.getItem(userTrialKey) || localStorage.getItem('direitoprime:trial_started');
    }
    if (!dateStr && !user && typeof localStorage !== 'undefined') {
      const nowIso = new Date().toISOString();
      try {
        localStorage.setItem(userTrialKey, nowIso);
        localStorage.setItem('direitoprime:trial_started', nowIso);
      } catch {}
      dateStr = nowIso;
    }
    return calcTrial(dateStr);
  }, [isPaidSubscriber, user, sub.startedAt]);

  const remainingMs = useMemo(() => {
    if (isPaidSubscriber || !trialInfo.trialExpiresAt) return 0;
    const expiresTime = new Date(trialInfo.trialExpiresAt).getTime();
    return Math.max(0, expiresTime - now);
  }, [isPaidSubscriber, trialInfo.trialExpiresAt, now]);

  const inTrial = remainingMs > 0;

  // Formatação do tempo restante (dias, horas, minutos, segundos)
  const formattedCountdown = useMemo(() => {
    if (isPaidSubscriber) return '';
    const totalSec = Math.floor(remainingMs / 1000);
    const days = Math.floor(totalSec / (24 * 3600));
    const hours = Math.floor((totalSec % (24 * 3600)) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    if (days > 0) {
      return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
    }
    return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
  }, [isPaidSubscriber, remainingMs]);

  // Se for assinante pago, não renderiza nada (mas todos os hooks foram executados estavelmente!)
  if (isPaidSubscriber) {
    return null;
  }

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic.selection();
    navigate('/assinatura');
  };

  if (variant === 'bar') {
    return (
      <div
        onClick={handleClick}
        data-allow-trial-click="true"
        data-trial-card="true"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick(e as any);
          }
        }}
        aria-label={inTrial ? `Teste gratuito de 3 dias: ${formattedCountdown}` : 'Teste de 3 dias encerrado: Seja Prime'}
        className="group relative cursor-pointer select-none overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1C160C]/95 via-[#130E06]/98 to-[#090703]/99 px-3.5 sm:px-4 min-h-[56px] py-2.5 backdrop-blur-xl shadow-[0_6px_20px_rgba(0,0,0,0.65),0_0_12px_rgba(245,158,11,0.15)] active:scale-[0.99] transition-all duration-200 hover:border-amber-300 flex items-center justify-between gap-3 w-full"
      >
        <div className="pointer-events-none absolute inset-0 z-0 opacity-60 overflow-hidden rounded-2xl">
          <HeroAnimatedWave themeColor="#F59E0B" />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-full w-full -skew-x-12 animate-[planos-shine_3.5s_ease-in-out_infinite]"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(251, 191, 36, 0.2) 50%, transparent 100%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3 min-w-0">
          {inTrial ? (
            <Clock className="w-7 h-7 text-amber-400 animate-pulse shrink-0 drop-shadow-[0_2px_8px_rgba(245,158,11,0.5)]" strokeWidth={2.2} />
          ) : (
            <Crown className="w-7 h-7 text-amber-400 shrink-0 drop-shadow-[0_2px_8px_rgba(245,158,11,0.5)]" strokeWidth={2} />
          )}
          <div className="flex flex-col min-w-0">
            <span className="text-[10.5px] sm:text-[11px] text-amber-100/85 font-medium leading-none truncate">
              {inTrial ? '3 dias grátis • Tempo restante' : 'Teste de 3 dias encerrado • Acesso limitado'}
            </span>
            <span className="font-mono font-black text-[13.5px] sm:text-sm text-amber-300 tracking-tight mt-0.5 truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              {inTrial ? formattedCountdown : 'Seja Prime'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="relative z-10 btn-attention-shine-loop shrink-0 py-2 px-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:brightness-110 text-slate-950 font-black text-[11px] tracking-wider uppercase flex items-center gap-1 active:scale-95 transition-all shadow-[0_2px_8px_rgba(245,158,11,0.3)] cursor-pointer"
        >
          <span>Assinar</span>
          <ArrowRight className="w-3.5 h-3.5 stroke-[2.8]" />
        </button>
      </div>
    );
  }

  return (
    <div
      onClick={handleClick}
      data-allow-trial-click="true"
      data-trial-card="true"
      role="button"
      tabIndex={0}
      aria-label={inTrial ? `Degustação gratuita: ${formattedCountdown}` : 'Período de teste encerrado: Seja Prime'}
      className="group relative cursor-pointer select-none overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#1C160C]/95 via-[#130E06]/98 to-[#090703]/99 p-2.5 sm:p-3 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.85),0_0_15px_rgba(245,158,11,0.2)] active:scale-95 transition-all duration-200 hover:border-amber-300 hover:shadow-[0_8px_30px_rgba(245,158,11,0.35)]"
    >
      {/* Luz ambiente dourada sutil de fundo */}
      <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full bg-amber-400/20 blur-xl pointer-events-none" />

      {/* Faixa de reflexo luminoso dinâmico (Shine sweep) passando no card */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-full w-full -skew-x-12 animate-[planos-shine_3.5s_ease-in-out_infinite]"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, rgba(251, 191, 36, 0.25) 50%, transparent 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col gap-1.5">
        {/* Topo + Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[10px] text-amber-200/70 font-medium leading-none">
              {inTrial ? '3 dias grátis:' : 'Tempo esgotado:'}
            </span>
            <span className="font-mono font-black text-xs sm:text-[13px] text-amber-300 tracking-tight mt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              {inTrial ? formattedCountdown : 'Seja Prime'}
            </span>
          </div>
          {inTrial ? (
            <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0 mt-0.5" />
          ) : (
            <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          )}
        </div>

        {/* Botão de Ação Assinar Minimalista em Dourado com reflexo */}
        <button
          type="button"
          onClick={handleClick}
          className="btn-attention-shine-loop mt-0.5 w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:brightness-110 text-slate-950 font-black text-[10.5px] sm:text-[11px] tracking-wider uppercase flex items-center justify-center gap-1 active:scale-95 transition-all shadow-[0_2px_8px_rgba(245,158,11,0.3)] cursor-pointer"
        >
          <span className="relative z-10">Assinar</span>
          <ArrowRight className="relative z-10 w-3 h-3 stroke-[2.8]" />
        </button>
      </div>
    </div>
  );
});
