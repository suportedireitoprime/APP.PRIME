-- ==============================================================================
-- 1. Agenda limpeza semanal de notificações lidas (> 90 dias) via pg_cron
-- ==============================================================================
DO $$
DECLARE
  existing_job_id bigint;
BEGIN
  SELECT jobid INTO existing_job_id
  FROM cron.job
  WHERE jobname = 'cleanup-old-notifications-weekly'
  LIMIT 1;

  IF existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(existing_job_id);
  END IF;

  PERFORM cron.schedule(
    'cleanup-old-notifications-weekly',
    '0 3 * * 1',
    $cmd$SELECT public.cleanup_old_notifications_and_logs();$cmd$
  );
END $$;

-- ==============================================================================
-- 2. Substitui índice trigram ocioso (68 MB) por FTS GIN (tsvector português)
-- ==============================================================================
DROP INDEX IF EXISTS public.idx_fc_cards_pergunta_trgm;
CREATE INDEX IF NOT EXISTS idx_fc_cards_pergunta_fts
  ON public.flashcards_cards
  USING gin (to_tsvector('portuguese', coalesce(pergunta, '')));

ANALYZE public.flashcards_cards;
