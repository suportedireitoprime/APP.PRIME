-- ==============================================================================
-- Migração: Desagendar cron promocional de Natal (R$ 49,90)
-- ==============================================================================
DO $$
DECLARE
  existing_job_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'cron' AND tablename = 'job') THEN
    SELECT jobid INTO existing_job_id
    FROM cron.job
    WHERE jobname = 'promo-natal-push-12h'
    LIMIT 1;

    IF existing_job_id IS NOT NULL THEN
      PERFORM cron.unschedule(existing_job_id);
    END IF;
  END IF;
END $$;
