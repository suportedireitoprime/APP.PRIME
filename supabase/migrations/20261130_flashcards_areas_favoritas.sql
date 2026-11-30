-- Favoritos de áreas de Flashcards sincronizados no Supabase (Single Source of Truth)
CREATE TABLE IF NOT EXISTS public.flashcards_areas_favoritas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  area_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_flashcards_areas_favoritas_user_area UNIQUE (user_id, area_key)
);

ALTER TABLE public.flashcards_areas_favoritas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own flashcard area favorites" ON public.flashcards_areas_favoritas;
CREATE POLICY "Users can view own flashcard area favorites"
  ON public.flashcards_areas_favoritas FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own flashcard area favorites" ON public.flashcards_areas_favoritas;
CREATE POLICY "Users can insert own flashcard area favorites"
  ON public.flashcards_areas_favoritas FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own flashcard area favorites" ON public.flashcards_areas_favoritas;
CREATE POLICY "Users can delete own flashcard area favorites"
  ON public.flashcards_areas_favoritas FOR DELETE
  USING (auth.uid() = user_id);
