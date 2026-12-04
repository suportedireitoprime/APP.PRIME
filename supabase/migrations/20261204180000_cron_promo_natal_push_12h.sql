-- ==============================================================================
-- Migração: Agendamento de Push Promocional de Natal (Vitalício R$ 49,90)
-- Frequência: A cada 12 horas (00:00 e 12:00 UTC = 21:00 e 09:00 BRT)
-- Público-alvo: Exclusivamente usuários sem assinatura ativa (filtrado na função)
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

    PERFORM cron.schedule(
      'promo-natal-push-12h',
      '0 0,12 * * *',
      $cmd$
      SELECT net.http_post(
        url := 'https://dnjrgpldcwcpoywamorr.supabase.co/functions/v1/promo-natal-push',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuanJncGxkY3djcG95d2Ftb3JyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2ODYxMzMsImV4cCI6MjA5ODI2MjEzM30.GuZuUn1ITbjsTYi_SjL-eFSCxdxxs3rUASArbMf62O0'
        ),
        body := '{}'::jsonb
      );
      $cmd$
    );
  END IF;
END $$;
