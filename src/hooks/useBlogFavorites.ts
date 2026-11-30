import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentSessionUser } from "@/lib/authSessionCache";
import { haptic } from "@/lib/nativeHaptics";

let memoryFavs: string[] | null = null;

/**
 * Gerencia favoritos do Blog sincronizados com `public.blog_post_favoritos` no Supabase,
 * mantendo snapshot em memória para resposta instantânea (0ms) na UI.
 */
export function useBlogFavorites() {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => memoryFavs ?? []);

  const fetchFromSupabase = useCallback(async () => {
    try {
      const user = await getCurrentSessionUser();
      if (!user) return;
      const { data, error } = await (supabase as any)
        .from("blog_post_favoritos")
        .select("post_id")
        .eq("user_id", user.id);
      if (!error && Array.isArray(data)) {
        const ids = data.map((r: { post_id: string }) => r.post_id);
        memoryFavs = ids;
        setFavoriteIds(ids);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void fetchFromSupabase();
    const onSync = () => {
      if (memoryFavs) setFavoriteIds([...memoryFavs]);
    };
    window.addEventListener("blog:favorites-updated", onSync);
    return () => window.removeEventListener("blog:favorites-updated", onSync);
  }, [fetchFromSupabase]);

  const toggleFavorite = useCallback(async (postId: string) => {
    haptic.selection();
    const user = await getCurrentSessionUser();
    if (!user) {
      toast.info("Entre na sua conta para salvar artigos na estante.");
      return;
    }

    const current = memoryFavs ?? [];
    const exists = current.includes(postId);
    const updated = exists ? current.filter((id) => id !== postId) : [...current, postId];

    memoryFavs = updated;
    setFavoriteIds(updated);
    window.dispatchEvent(new Event("blog:favorites-updated"));

    if (exists) {
      toast.success("Artigo removido dos salvos");
      const { error } = await (supabase as any)
        .from("blog_post_favoritos")
        .delete()
        .eq("user_id", user.id)
        .eq("post_id", postId);
      if (error) {
        memoryFavs = current;
        setFavoriteIds(current);
      }
    } else {
      toast.success("Artigo salvo na sua estante!");
      const { error } = await (supabase as any)
        .from("blog_post_favoritos")
        .upsert({ user_id: user.id, post_id: postId }, { onConflict: "user_id,post_id" });
      if (error) {
        memoryFavs = current;
        setFavoriteIds(current);
      }
    }
  }, []);

  return { favoriteIds, toggleFavorite };
}
