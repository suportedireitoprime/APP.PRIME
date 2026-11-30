-- Suporte a artigos HTML interativos com animação narrada e favoritos remotos no Blog
ALTER TABLE public.blog_edicao_posts
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS html_url text,
  ADD COLUMN IF NOT EXISTS animacao_url text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_blog_edicao_posts_slug
  ON public.blog_edicao_posts (slug)
  WHERE slug IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.blog_post_favoritos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_blog_post_favoritos_user_post UNIQUE (user_id, post_id)
);

ALTER TABLE public.blog_post_favoritos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own blog favorites" ON public.blog_post_favoritos;
CREATE POLICY "Users can view own blog favorites"
  ON public.blog_post_favoritos FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own blog favorites" ON public.blog_post_favoritos;
CREATE POLICY "Users can insert own blog favorites"
  ON public.blog_post_favoritos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own blog favorites" ON public.blog_post_favoritos;
CREATE POLICY "Users can delete own blog favorites"
  ON public.blog_post_favoritos FOR DELETE
  USING (auth.uid() = user_id);
