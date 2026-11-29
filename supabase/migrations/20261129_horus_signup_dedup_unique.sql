-- Deduplica eventuais registros antigos de notificação de cadastro no Hórus
WITH ranked_by_user AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at ASC, id ASC) AS rn
  FROM public.app_events
  WHERE event_name = 'admin_notified_signup'
    AND user_id IS NOT NULL
)
DELETE FROM public.app_events
WHERE id IN (SELECT id FROM ranked_by_user WHERE rn > 1);

WITH ranked_by_email AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY lower(email) ORDER BY created_at ASC, id ASC) AS rn
  FROM public.app_events
  WHERE event_name = 'admin_notified_signup'
    AND email IS NOT NULL
)
DELETE FROM public.app_events
WHERE id IN (SELECT id FROM ranked_by_email WHERE rn > 1);

-- Índices únicos parciais: trava atômica contra envios duplicados concorrentes
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_events_admin_signup_user
  ON public.app_events (user_id)
  WHERE event_name = 'admin_notified_signup' AND user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_events_admin_signup_email
  ON public.app_events (lower(email))
  WHERE event_name = 'admin_notified_signup' AND email IS NOT NULL;
