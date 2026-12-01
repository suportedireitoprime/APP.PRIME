import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

// Cache em memória da plataforma e modelo do aparelho para o heartbeat de presença
let cachedClientInfo: { platform: string; device_model: string | null } | null = null;

async function getClientDeviceInfo(): Promise<{ platform: string; device_model: string | null }> {
  if (cachedClientInfo) return cachedClientInfo;
  const platform = Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let device_model: string | null = null;

  if (Capacitor.isNativePlatform()) {
    try {
      const { Device } = await import('@capacitor/device');
      const info = await Device.getInfo();
      const str = [info.manufacturer, info.model].filter(Boolean).join(' ').trim();
      if (str) device_model = str.slice(0, 36);
    } catch {
      /* fallback para UA */
    }
  }

  if (!device_model && ua) {
    const androidModel = ua.match(/Android\s+[\d.]+[^;]*;\s*([^;)]+?)(?:\s+Build\/|;|\))/i);
    if (androidModel?.[1] && !/^K$/i.test(androidModel[1].trim())) {
      device_model = androidModel[1].trim().slice(0, 28);
    } else if (/iPhone/i.test(ua)) {
      device_model = 'iPhone';
    } else if (/iPad/i.test(ua)) {
      device_model = 'iPad';
    } else if (/Android/i.test(ua)) {
      device_model = 'Android';
    } else if (/Windows/i.test(ua)) {
      device_model = 'Windows';
    } else if (/Macintosh|Mac OS/i.test(ua)) {
      device_model = 'Mac';
    } else if (/Linux/i.test(ua)) {
      device_model = 'Linux';
    }
  }

  cachedClientInfo = { platform, device_model };
  return cachedClientInfo;
}

// Global presence state mantido para compatibilidade
const presenceState: Record<string, any[]> = {};

export function getPresenceState() {
  return presenceState;
}

export function usePresenceTracker() {
  const { user } = useAuth();
  const location = useLocation();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const routeRef = useRef(location.pathname);

  // Keep routeRef in sync
  useEffect(() => {
    routeRef.current = location.pathname;
  }, [location.pathname]);

  // Heartbeat no Postgres (user_activity_log) a cada 30 segundos com proteção estrita de visibilidade e sessão
  useEffect(() => {
    if (!user?.id) return;

    let isDisposed = false;

    const upsert = async () => {
      if (isDisposed) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData?.session?.access_token) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          return;
        }

        const clientInfo = await getClientDeviceInfo();
        const { error } = await supabase
          .from('user_activity_log')
          .upsert(
            {
              user_id: user.id,
              email: user.email ?? '',
              display_name: user.user_metadata?.display_name ?? user.email?.split('@')[0] ?? '',
              current_route: routeRef.current,
              last_seen_at: new Date().toISOString(),
              platform: clientInfo.platform,
              device_model: clientInfo.device_model,
            },
            { onConflict: 'user_id' }
          );

        if (error) {
          if (error.code === '401' || error.code === '42501' || error.message?.includes('JWT')) {
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
          }
        }
      } catch {
        /* silencia erros de rede pontuais */
      }
    };

    const startHeartbeat = () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      void upsert();
      intervalRef.current = setInterval(upsert, 30_000);
    };

    const stopHeartbeat = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      startHeartbeat();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        startHeartbeat();
      } else {
        stopHeartbeat();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      stopHeartbeat();
    };
  }, [user?.id, user?.email, user?.user_metadata]);
}
