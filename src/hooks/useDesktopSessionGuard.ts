import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Capacitor } from '@capacitor/core';
import { callDesktopLink } from '@/lib/desktopLinkApi';

export const DESKTOP_SESSION_KEY = 'vacatio.desktop_session_id';

/**
 * Watchdog para sessões desktop:
 * - consulta o backend a cada 30s apenas com a aba ativa.
 * - se a sessão foi revogada (outro desktop escaneou o QR) ou expirou (24h),
 *   faz signOut local e redireciona para /auth.
 */
export function useDesktopSessionGuard(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined') return;
    // Só desktop web (não nativo).
    if (Capacitor.isNativePlatform?.()) return;

    const sessionId = window.localStorage.getItem(DESKTOP_SESSION_KEY);
    if (!sessionId) return;

    let stopped = false;

    const check = async () => {
      if (stopped) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      try {
        const j = await callDesktopLink<any>({ action: 'session_status', session_id: sessionId });
        if (stopped) return;
        // Garante que o usuário ainda está usando essa sessão QR (não logou por outro método no meio tempo)
        if (window.localStorage.getItem(DESKTOP_SESSION_KEY) !== sessionId) return;
        if (j?.status === 'revoked') {
          window.localStorage.removeItem(DESKTOP_SESSION_KEY);
          await supabase.auth.signOut();
          toast.error('Este computador foi desconectado porque outro dispositivo escaneou o QR.');
          window.location.href = '/auth';
        } else if (j?.status === 'expired' || j?.status === 'not_found') {
          window.localStorage.removeItem(DESKTOP_SESSION_KEY);
          await supabase.auth.signOut();
          toast.info('Sua sessão no desktop expirou. Escaneie o QR novamente.');
          window.location.href = '/auth';
        }
      } catch {
        /* rede — ignora */
      }
    };

    // Primeira checagem depois de 5s (evita corrida no login recente).
    const first = window.setTimeout(check, 5000);
    const interval = window.setInterval(check, 30000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [enabled]);
}
