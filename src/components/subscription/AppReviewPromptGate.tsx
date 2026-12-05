import { useEffect, useRef, useState, memo } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import AvaliarAppSheet from '@/components/vademecum/sheets/AvaliarAppSheet';
import { msUntilDay3Last5h, resolveReviewPromptStage } from '@/lib/appReviewSchedule';

const SESSION_INCREMENTED_KEY = 'ej_review_session_counted_v1';

export const AppReviewPromptGate = memo(function AppReviewPromptGate() {
  const { user } = useAuth();
  const sub = useSubscription();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const checkedRef = useRef<string | null>(null);

  const isExemptRoute =
    location.pathname === '/auth' ||
    location.pathname === '/landing' ||
    location.pathname === '/onboarding' ||
    location.pathname === '/assinatura' ||
    location.pathname === '/assinatura-2' ||
    location.pathname === '/planos/ativos' ||
    location.pathname === '/suporte-publico' ||
    location.pathname.startsWith('/admin');

  useEffect(() => {
    if (!user?.id || sub.loading || sub.isTrialExpired || isExemptRoute) return;
    if (checkedRef.current === user.id) return;
    checkedRef.current = user.id;

    let cancelled = false;
    let openTimer: number | undefined;
    let day3Timer: number | undefined;

    const run = async () => {
      try {
        const { data: existing } = await supabase
          .from('app_review_prompts' as any)
          .select('open_count, shown_stages, rated_at')
          .eq('user_id', user.id)
          .maybeSingle();

        if (cancelled) return;
        const row = existing as { open_count?: number; shown_stages?: string[]; rated_at?: string | null } | null;

        if (row?.rated_at) return;

        let openCount = row?.open_count ?? 0;
        const shownStages = Array.isArray(row?.shown_stages) ? row.shown_stages : [];

        // Incrementa 1x por sessão de abertura do app e persiste no Supabase
        const alreadyCountedSession =
          typeof sessionStorage !== 'undefined' &&
          sessionStorage.getItem(SESSION_INCREMENTED_KEY) === user.id;

        if (!alreadyCountedSession) {
          openCount += 1;
          try {
            sessionStorage.setItem(SESSION_INCREMENTED_KEY, user.id);
          } catch {}
          await supabase.from('app_review_prompts' as any).upsert({
            user_id: user.id,
            open_count: openCount,
            shown_stages: shownStages,
            updated_at: new Date().toISOString(),
          });
        }

        if (cancelled) return;

        const createdAt = user.created_at || sub.startedAt;
        const stage = resolveReviewPromptStage({
          createdAt,
          openCount,
          shownStages,
          ratedAt: row?.rated_at ?? null,
        });

        const triggerStage = async (targetStage: string) => {
          if (cancelled) return;
          const nextStages = Array.from(new Set([...shownStages, targetStage]));
          await supabase.from('app_review_prompts' as any).upsert({
            user_id: user.id,
            open_count: openCount,
            shown_stages: nextStages,
            updated_at: new Date().toISOString(),
          });
          if (!cancelled) setOpen(true);
        };

        if (stage) {
          openTimer = window.setTimeout(() => {
            void triggerStage(stage);
          }, 900);
        } else {
          // Se estiver no dia 3 antes da janela de 5h finais, agenda disparo exato
          const waitMs = msUntilDay3Last5h(createdAt);
          if (waitMs && waitMs > 0 && !shownStages.includes('day3_last5h')) {
            day3Timer = window.setTimeout(() => {
              void triggerStage('day3_last5h');
            }, waitMs + 250);
          }
        }
      } catch {
        // silencia falhas de rede/offline sem afetar navegação
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (openTimer) clearTimeout(openTimer);
      if (day3Timer) clearTimeout(day3Timer);
    };
  }, [user?.id, user?.created_at, sub.loading, sub.isTrialExpired, sub.startedAt, isExemptRoute]);

  const handleRated = () => {
    if (!user?.id) return;
    void supabase
      .from('app_review_prompts' as any)
      .upsert({
        user_id: user.id,
        rated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
  };

  if (isExemptRoute || !user?.id) return null;

  return (
    <AvaliarAppSheet
      open={open}
      onClose={() => setOpen(false)}
      onRated={handleRated}
    />
  );
});
