-- 1. Deduplica eventuais registros antigos de notificação de assinatura por payment_id
WITH ranked_sub AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY (metadata->>'payment_id')
           ORDER BY created_at ASC, id ASC
         ) AS rn
  FROM public.app_events
  WHERE event_name = 'admin_notified_subscription'
    AND metadata->>'payment_id' IS NOT NULL
    AND metadata->>'payment_id' <> ''
)
DELETE FROM public.app_events
WHERE id IN (SELECT id FROM ranked_sub WHERE rn > 1);

-- Índice único parcial por payment_id para trava atômica de assinaturas
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_events_admin_subscription_payment
  ON public.app_events ((metadata->>'payment_id'))
  WHERE event_name = 'admin_notified_subscription'
    AND metadata->>'payment_id' IS NOT NULL
    AND metadata->>'payment_id' <> '';

-- 2. Trigger backend no INSERT de public.profiles via pg_net
-- Garante notificação mesmo se o usuário fechar o navegador logo após OAuth,
-- e o Claim-Before-Send no notify-admin evita duplicidade com o frontend.
CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://dnjrgpldcwcpoywamorr.supabase.co/functions/v1/horus/notify-admin',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuanJncGxkY3djcG95d2Ftb3JyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2ODYxMzMsImV4cCI6MjA5ODI2MjEzM30.GuZuUn1ITbjsTYi_SjL-eFSCxdxxs3rUASArbMf62O0'
    ),
    body := jsonb_build_object(
      'action', 'notify_signup',
      'user_id', NEW.id,
      'email', NEW.email,
      'name', NEW.display_name,
      'phone', COALESCE(NEW.whatsapp_number, NEW.telefone),
      'method', 'profile_trigger'
    )
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Nunca bloqueia o cadastro caso o pg_net falhe
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_created_notify_admin ON public.profiles;
CREATE TRIGGER on_profile_created_notify_admin
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_admin_new_profile();
