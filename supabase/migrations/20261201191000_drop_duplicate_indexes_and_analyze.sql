-- ==============================================================================
-- FASE 2 & 3: Remoção de 32 índices duplicados, ANALYZE e função de retenção
-- ==============================================================================

DROP INDEX IF EXISTS public.idx_apple_csr_storage_user_id;
DROP INDEX IF EXISTS public.idx_artigo_ai_cache_lookup;
DROP INDEX IF EXISTS public.artigo_videoaulas_cache_lookup_idx;
DROP INDEX IF EXISTS public.idx_assinatura_cancelamentos_user_id;
DROP INDEX IF EXISTS public.idx_biblioteca_leitura_nativa_lookup;
DROP INDEX IF EXISTS public.idx_blog_post_views_post_created;
DROP INDEX IF EXISTS public.device_tokens_token_unique;
DROP INDEX IF EXISTS public.flashcards_desafios_trilha_ordem_idx;
DROP INDEX IF EXISTS public.idx_fc_prog_user_card;
DROP INDEX IF EXISTS public.horus_conversations_phone_created_idx;
DROP INDEX IF EXISTS public.horus_user_stats_telefone_idx;
DROP INDEX IF EXISTS public.horus_user_stats_user_id_idx;
DROP INDEX IF EXISTS public.horus_whatsapp_users_phone_uidx;
DROP INDEX IF EXISTS public.idx_horus_whatsapp_users_user_id;
DROP INDEX IF EXISTS public.jurisprudencia_cache_lookup_idx;
DROP INDEX IF EXISTS public.idx_legacy_subscribers_claimed;
DROP INDEX IF EXISTS public.idx_legacy_subscribers_lower_email;
DROP INDEX IF EXISTS public.idx_lei_seca_lembretes_user_id;
DROP INDEX IF EXISTS public.lei_seca_licoes_trilha_parte_idx;
DROP INDEX IF EXISTS public.lei_seca_progresso_user_idx;
DROP INDEX IF EXISTS public.idx_mentor_perfil_user_id;
DROP INDEX IF EXISTS public.idx_newsletter_subscriptions_user_id;
DROP INDEX IF EXISTS public.idx_noticias_juridicas_busca_trgm;
DROP INDEX IF EXISTS public.idx_notification_read_state_user_id;
DROP INDEX IF EXISTS public.idx_questoes_desafios_trilha_ordem;
DROP INDEX IF EXISTS public.idx_activity_last_seen;
DROP INDEX IF EXISTS public.idx_user_activity_state_user_id;
DROP INDEX IF EXISTS public.idx_user_last_location_user_id;
DROP INDEX IF EXISTS public.idx_user_preferences_user_id;
DROP INDEX IF EXISTS public.idx_user_push_prefs_user;
DROP INDEX IF EXISTS public.idx_user_reminder_preferences_user_id;
DROP INDEX IF EXISTS public.idx_user_sessions_started;

-- Atualiza estatísticas do Query Planner nas maiores tabelas do projeto
ANALYZE public.vade_mecum_artigos;
ANALYZE public.flashcards_cards;
ANALYZE public.user_notifications;
ANALYZE public.biblioteca_leitura_nativa;
ANALYZE public.questoes;
ANALYZE public.noticias_juridicas;
ANALYZE public.aprender_blocos;
ANALYZE public.resumos_juridicos;
ANALYZE public.jurisprudencia_cache;
ANALYZE public.radar_proposicoes;
ANALYZE public.profiles;
ANALYZE public.user_sessions;
ANALYZE public.user_activity_log;

-- Função de retenção para limpeza periódica de notificações lidas antigas (> 90 dias)
CREATE OR REPLACE FUNCTION public.cleanup_old_notifications_and_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  deleted_notifs integer := 0;
BEGIN
  DELETE FROM public.user_notifications
  WHERE read = true
    AND created_at < now() - interval '90 days';
  GET DIAGNOSTICS deleted_notifs = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_notifications', deleted_notifs,
    'executed_at', now()
  );
END;
$$;
