import React, { useState, useEffect, memo } from 'react';
import { useLocation } from 'react-router-dom';
import { useSubscription, calcTrial } from '@/hooks/useSubscription';
import { useAuth } from '@/hooks/useAuth';
import { isAdminEmail } from '@/lib/adminEmails';
import { TelaPosTrialView } from '@/components/subscription/TelaPosTrialView';
import useBodyScrollLock from '@/hooks/useBodyScrollLock';

export const TrialExpiredGate = memo(function TrialExpiredGate() {
  const { user } = useAuth();
  const location = useLocation();
  const sub = useSubscription();
  const [dismissed, setDismissed] = useState(false);

  const isPaidSubscriber =
    sub.isAdminOverride ||
    isAdminEmail(user?.email) ||
    (sub.isPremium && !sub.isTrial);

  const isExemptRoute =
    location.pathname === '/auth' ||
    location.pathname === '/landing' ||
    location.pathname === '/assinatura' ||
    location.pathname === '/assinatura-2' ||
    location.pathname === '/planos/ativos' ||
    location.pathname === '/termos' ||
    location.pathname === '/privacidade' ||
    location.pathname === '/suporte' ||
    location.pathname === '/suporte-publico' ||
    location.pathname.startsWith('/admin');

  const [, setTick] = useState(0);

  const userCreatedAt =
    user?.created_at ||
    sub.startedAt ||
    (user?.id && typeof localStorage !== 'undefined'
      ? localStorage.getItem(`direitoprime:user_created_at:${user.id}`)
      : null);

  useEffect(() => {
    if (isPaidSubscriber || !user) return;
    const trial = calcTrial(userCreatedAt);
    if (trial.inTrial && trial.trialRemainingMs > 0) {
      const timer = setTimeout(() => {
        setTick((t) => t + 1);
      }, trial.trialRemainingMs + 100);
      return () => clearTimeout(timer);
    }
  }, [isPaidSubscriber, user, userCreatedAt]);

  const trialInfo = calcTrial(userCreatedAt);
  const isExpired =
    !!user &&
    !sub.loading &&
    !isPaidSubscriber &&
    (trialInfo.trialExpired || sub.isTrialExpired);

  const shouldInterceptTaps = isExpired && !isExemptRoute;
  const shouldShowOverlay = shouldInterceptTaps && !dismissed;

  useBodyScrollLock(shouldShowOverlay);

  // Após fechar o aviso inicial, qualquer toque na tela reabre a tela de tempo esgotado
  useEffect(() => {
    if (!shouldInterceptTaps || !dismissed) return;

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-allow-trial-click="true"], [data-trial-card="true"]')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setDismissed(false);
    };

    document.addEventListener('click', handleGlobalClick, true);
    return () => {
      document.removeEventListener('click', handleGlobalClick, true);
    };
  }, [shouldInterceptTaps, dismissed]);

  if (!shouldShowOverlay) {
    return null;
  }

  return (
    <TelaPosTrialView
      canDismiss={true}
      onVoltar={() => setDismissed(true)}
    />
  );
});
