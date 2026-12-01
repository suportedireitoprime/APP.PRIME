-- ==============================================================================
-- FASE 1: Hardening de RLS e SECURITY DEFINER
-- ==============================================================================

-- 1. Fixar search_path em função SECURITY DEFINER
ALTER FUNCTION public.admin_lista_dia(text, date) SET search_path = public, pg_temp;

-- 2. Explicitar política service_role nas 5 tabelas internas com policy_count = 0
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'desktop_link_tokens',
    'horus_qr_cache',
    'horus_verification_codes',
    'smart_link_claims',
    'vademecum_historico_alteracoes'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS service_role_all ON public.%I;', t);
    EXECUTE format(
      'CREATE POLICY service_role_all ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true);',
      t
    );
  END LOOP;
END $$;

-- 3. Corrigir device_tokens UPDATE para exigir posse do registro
DROP POLICY IF EXISTS "Users can update their device tokens" ON public.device_tokens;
CREATE POLICY "Users can update their device tokens" ON public.device_tokens
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Fechar escrita pública irrestrita em tabelas de conteúdo/admin/sistema
-- Vade Mecum artigos (escrita somente admin/service_role)
DROP POLICY IF EXISTS vade_mecum_artigos_update_all ON public.vade_mecum_artigos;
CREATE POLICY vade_mecum_artigos_update_admin ON public.vade_mecum_artigos
  FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- Narrações de artigos
DROP POLICY IF EXISTS narracoes_delete_all ON public.narracoes_artigos;
DROP POLICY IF EXISTS narracoes_insert_all ON public.narracoes_artigos;
DROP POLICY IF EXISTS narracoes_update_all ON public.narracoes_artigos;
CREATE POLICY narracoes_admin_manage ON public.narracoes_artigos
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- Narração config, logs e testes
DROP POLICY IF EXISTS narracao_leis_config_update_all ON public.narracao_leis_config;
CREATE POLICY narracao_leis_config_admin ON public.narracao_leis_config
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS narracao_leis_logs_insert_all ON public.narracao_leis_logs;
CREATE POLICY narracao_leis_logs_admin ON public.narracao_leis_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS narracao_testes_cache_all ON public.narracao_testes_cache;
CREATE POLICY narracao_testes_cache_admin ON public.narracao_testes_cache
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- Blog edição (posts, config, temas, logs) -> somente admin (leitura pública permanece nas policies de SELECT)
DROP POLICY IF EXISTS "Permitir gravacao de posts do blog" ON public.blog_edicao_posts;
DROP POLICY IF EXISTS "auth manage posts" ON public.blog_edicao_posts;
CREATE POLICY blog_edicao_posts_admin_manage ON public.blog_edicao_posts
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "auth write config" ON public.blog_edicao_config;
CREATE POLICY blog_edicao_config_admin_manage ON public.blog_edicao_config
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "auth manage temas" ON public.blog_edicao_temas;
CREATE POLICY blog_edicao_temas_admin_manage ON public.blog_edicao_temas
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "auth insert logs" ON public.blog_edicao_logs;
CREATE POLICY blog_edicao_logs_admin_insert ON public.blog_edicao_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_user(auth.uid()));

-- Push campaigns & insights & trial_notifications_sent
DROP POLICY IF EXISTS "Allow admin to write push_campaigns" ON public.push_campaigns;
CREATE POLICY push_campaigns_admin_write ON public.push_campaigns
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Allow service role full access on push_insights" ON public.push_insights;
CREATE POLICY push_insights_service_role_all ON public.push_insights
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS all_trial_notifications ON public.trial_notifications_sent;

-- Legislação alterações, scraped updates e design prompts
DROP POLICY IF EXISTS "Permitir tudo anonimo nas alteracoes" ON public.legislacao_alteracoes;
CREATE POLICY legislacao_alteracoes_admin_manage ON public.legislacao_alteracoes
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Permite insercao e delecao scraped_updates" ON public.scraped_article_updates;
CREATE POLICY scraped_article_updates_admin_manage ON public.scraped_article_updates
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "auth write design prompts" ON public.design_imagens_prompts;
CREATE POLICY design_imagens_prompts_admin_manage ON public.design_imagens_prompts
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- Simulados (catálogo sem user_id): escrita restrita a admins
DROP POLICY IF EXISTS "Enable all access for authenticated users on simulados" ON public.simulados;
CREATE POLICY simulados_admin_manage ON public.simulados
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Enable all access for authenticated users on simulado_exams" ON public.simulado_exams;
CREATE POLICY simulado_exams_admin_manage ON public.simulado_exams
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Enable all access for authenticated users on simulado_questions" ON public.simulado_questions;
CREATE POLICY simulado_questions_admin_manage ON public.simulado_questions
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
