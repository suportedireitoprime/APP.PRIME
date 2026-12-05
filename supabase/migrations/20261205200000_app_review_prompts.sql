-- ==============================================================================
-- Tabela para controle remoto dos prompts de avaliação do app (Single Source of Truth)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.app_review_prompts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  open_count integer NOT NULL DEFAULT 0,
  shown_stages text[] NOT NULL DEFAULT '{}',
  rated_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_review_prompts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'app_review_prompts' AND policyname = 'Users manage own review prompts'
  ) THEN
    CREATE POLICY "Users manage own review prompts"
      ON public.app_review_prompts
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
