-- Adiciona colunas de plataforma e modelo do aparelho em user_activity_log (presença em tempo real)
ALTER TABLE public.user_activity_log
  ADD COLUMN IF NOT EXISTS platform text,
  ADD COLUMN IF NOT EXISTS device_model text;

-- Garante que administradores possam ler user_sessions de todos os usuários para exibir plataforma e dispositivo no Admin
DROP POLICY IF EXISTS admin_select_user_sessions_all ON public.user_sessions;
CREATE POLICY admin_select_user_sessions_all ON public.user_sessions
  FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()) OR auth.uid() = user_id);
