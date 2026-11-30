import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentSessionUser } from "@/lib/authSessionCache";
import { haptic } from "@/lib/nativeHaptics";

let memoryAreaFavs: string[] | null = null;

/**
 * Gerencia áreas favoritas de Flashcards sincronizadas com `public.flashcards_areas_favoritas`
 * no Supabase, mantendo snapshot em memória para resposta instantânea (0ms) na UI.
 */
export function useFlashcardsAreaFavorites() {
  const [favoriteAreas, setFavoriteAreas] = useState<string[]>(() => memoryAreaFavs ?? []);

  const fetchFromSupabase = useCallback(async () => {
    try {
      const user = await getCurrentSessionUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("flashcards_areas_favoritas")
        .select("area_key")
        .eq("user_id", user.id);
      if (!error && Array.isArray(data)) {
        const keys = data.map((r) => r.area_key);
        memoryAreaFavs = keys;
        setFavoriteAreas(keys);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void fetchFromSupabase();
    const onSync = () => {
      if (memoryAreaFavs) setFavoriteAreas([...memoryAreaFavs]);
    };
    window.addEventListener("flashcards:favorites-updated", onSync);
    return () => window.removeEventListener("flashcards:favorites-updated", onSync);
  }, [fetchFromSupabase]);

  const toggleAreaFavorite = useCallback(
    async (areaKey: string, altKeys: string[] = []): Promise<boolean> => {
      try {
        haptic.selection();
      } catch {}
      const user = await getCurrentSessionUser();
      if (!user) {
        toast.info("Entre na sua conta para salvar matérias favoritas.");
        return false;
      }

      const current = memoryAreaFavs ?? [];
      const allKeys = [areaKey, ...altKeys].filter(Boolean);
      const isCurrentlyFav = allKeys.some((k) => current.includes(k));
      const updated = isCurrentlyFav
        ? current.filter((k) => !allKeys.includes(k))
        : [...current, areaKey];

      memoryAreaFavs = updated;
      setFavoriteAreas(updated);
      window.dispatchEvent(new Event("flashcards:favorites-updated"));

      if (isCurrentlyFav) {
        const { error } = await supabase
          .from("flashcards_areas_favoritas")
          .delete()
          .eq("user_id", user.id)
          .in("area_key", allKeys);
        if (error) {
          memoryAreaFavs = current;
          setFavoriteAreas(current);
        }
        return false;
      } else {
        const { error } = await supabase
          .from("flashcards_areas_favoritas")
          .upsert({ user_id: user.id, area_key: areaKey }, { onConflict: "user_id,area_key" });
        if (error) {
          memoryAreaFavs = current;
          setFavoriteAreas(current);
        }
        return true;
      }
    },
    []
  );

  return { favoriteAreas, toggleAreaFavorite };
}
