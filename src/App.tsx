// @ts-nocheck
import { lazy, Suspense, useEffect, useState } from "react";

import { initAnalytics, trackPageview, setAnalyticsUserWithProfile } from "@/lib/analytics";
import { useScreenTracking } from "@/lib/screenTracking";
import { initNavTelemetry, markRouteChange } from "@/lib/navTelemetry";
import { prefetchNearby } from "@/lib/nearbyPrefetch";

// IntroOverlay desativado: o app agora usa apenas o splash nativo estático.
// import IntroOverlay from "@/components/IntroOverlay";
import { SkipToContent } from "@/components/a11y/SkipToContent";
const AnalyticsDebugPanel = lazy(() => import("@/components/AnalyticsDebugPanel"));
import { Capacitor } from '@capacitor/core';



// Boot GA4 o mais cedo possível (Consent Mode v2 default = denied).
if (typeof window !== "undefined") {
  const scheduleAnalytics = () => {
    initAnalytics();
    initNavTelemetry();
    import("@/lib/enableMouseDragScroll").then((m) => m.enableMouseDragScroll());
    import("@/lib/appMetrics").then((m) => m.startAppMetrics());
  };
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(scheduleAnalytics, { timeout: 3000 });
  } else {
    setTimeout(scheduleAnalytics, 1500);
  }
}
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { BrowserRouter, HashRouter, Route, Routes, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";

// Electron e GitHub Pages (subpastas como /APP.PRIME/) usam HashRouter (/#/rota)
// para evitar erro 404 em assets e rotas estáticas.
const isStaticSubpath = typeof window !== "undefined" && window.location.hostname.endsWith("github.io");
const Router = typeof window !== "undefined" && ((window as any).desktopApp?.isElectron || isStaticSubpath)
  ? HashRouter
  : BrowserRouter;

import PageTransition from "@/components/PageTransition";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { routePrefetch, prefetchRoute } from "@/lib/routePrefetch";
import { Toaster as Sonner } from "@/components/ui/sonner";
import OfflineStatusBadge from "@/components/OfflineStatusBadge";
const OfflineWatcher = lazy(() => import("@/components/OfflineWatcher"));
import BackToTop from "@/components/ui/back-to-top";
import ScrollToTop from "@/components/ScrollToTop";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { usePresenceTracker } from "@/hooks/usePresenceTracker";
import { useNativePermissions } from "@/hooks/useNativePermissions";
import AtivarNotificacoesGate from "@/components/notificacoes/AtivarNotificacoesGate";
import { usePushJourneyTracker } from "@/hooks/usePushJourneyTracker";
import { ThemeProvider } from "@/hooks/useTheme";
import { useHorusStatsSync } from "@/hooks/useHorusStatsSync";
import { useSessionTracker } from "@/hooks/useSessionTracker";
import { useDesktopSessionGuard } from "@/hooks/useDesktopSessionGuard";
import { useProfileSummary } from "@/hooks/useProfileSummary";
import brasaoImgAsset from '@/assets/brasao-republica.webp';
const brasaoImg = brasaoImgAsset;
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { RecordingProvider } from "@/contexts/RecordingContext";
import { UniversalMediaPlayerProvider } from "@/contexts/UniversalMediaPlayerProvider";
const GlobalAudioaulasMiniPlayer = lazy(() => import("@/components/audioaulas/GlobalAudioaulasMiniPlayer"));
const GlobalAudiobookMiniPlayer = lazy(() => import("@/components/audiobooks/GlobalAudiobookMiniPlayer"));
const AudiobookPlayerModal = lazy(() => import("@/components/audiobooks/AudiobookPlayerModal"));
const GlobalResumoMiniPlayer = lazy(() => import("./components/biblioteca/GlobalResumoMiniPlayer.tsx").then(m => ({ default: m.GlobalResumoMiniPlayer })));
const ResumoLivroAudioSheet = lazy(() => import("./components/biblioteca/ResumoLivroAudioSheet.tsx"));
const GlobalVideoaulaMiniPlayer = lazy(() => import("@/components/videoaulas/GlobalVideoaulaMiniPlayer"));
const GeofencePresenceBanner = lazy(() => import("@/components/GeofencePresenceBanner"));
const ReminderInAppBanner = lazy(() => import("@/components/ReminderInAppBanner"));
const InAppPushPopup = lazy(() => import("@/components/ui/InAppPushPopup"));
const HorusTakeoverNoticeDialog = lazy(() => import("@/components/horus/HorusTakeoverNoticeDialog"));
const ForceUpdateScreen = lazy(() => import("@/components/ForceUpdateScreen"));
const RouteInspectorBar = lazy(() => import("@/components/admin/rotas/RouteInspectorBar"));
import { useAppUpdateStore } from "@/lib/appUpdateStore";
import { scheduleAppWarmup } from "@/services/appWarmupService";
import { scheduleBackgroundImageWarmup } from "@/services/imageBackgroundSync";
import { populateFTS5FromBundle } from "@/services/fts5Populator";
const GlobalDelayedPrompts = lazy(() => import("@/components/GlobalDelayedPrompts").then((m) => ({ default: m.GlobalDelayedPrompts })));
const AppSplashScreen = lazy(() => import("@/components/ui/AppSplashScreen"));
import { useBoletimNotificacaoLocal } from "@/hooks/useBoletimNotificacaoLocal";


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 24 * 60 * 60 * 1000, // 24h: cache extremamente agressivo para performance máxima
      gcTime: 24 * 60 * 60 * 1000, // 24h para persistência
      retry: 2,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

const queryPersister = typeof window !== 'undefined'
  ? createAsyncStoragePersister({
      storage: {
        getItem: async (key) => {
          if (Capacitor.isNativePlatform()) {
            const { localDb } = await import('@/services/localDb');
            if (localDb.available) return localDb.getKv(key);
          }
          return idbGet(key).then((v) => (v == null ? null : v as string));
        },
        setItem: async (key, value) => {
          if (Capacitor.isNativePlatform()) {
            const { localDb } = await import('@/services/localDb');
            if (localDb.available) return localDb.setKv(key, value);
          }
          return idbSet(key, value).then(() => undefined);
        },
        removeItem: async (key) => {
          if (Capacitor.isNativePlatform()) {
            const { localDb } = await import('@/services/localDb');
            if (localDb.available) return localDb.delKv(key);
          }
          return idbDel(key).then(() => undefined);
        },
      },
      key: 'rq-cache-v1',
      throttleTime: 1500,
      maxAge: 24 * 60 * 60 * 1000,
    })
  : undefined;

function ForceUpdateWrapper() {
  const isUpdateRequired = useAppUpdateStore((s) => s.isUpdateRequired);
  return isUpdateRequired ? <ForceUpdateScreen /> : null;
}

const AnimatedRoutes = lazy(() => import("./AppRoutes"));

function AppWarmupInitializer() {
  const qc = useQueryClient();
  useBoletimNotificacaoLocal();
  useEffect(() => {
    scheduleAppWarmup(qc);
    scheduleBackgroundImageWarmup();
    if (Capacitor.isNativePlatform()) {
      // Notifica o CapgoUpdater imediatamente no mount para evitar Semaphore timeout (10s) no boot.
      import('@capgo/capacitor-updater').then((m) => m.CapacitorUpdater.notifyAppReady()).catch(() => {});
      import('@/lib/nativo/notificacaoLocalManager').then((m) => {
        void m.registrarCanaisEAcoesLocais();
        void m.agendarRetencaoStreakDiario();
      });
      import('@/lib/nativo/notificacaoAcoes').then((m) => {
        void m.registrarAcoesNotificacao();
      });
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && Capacitor.isNativePlatform()) {
        import('@/lib/nativo/notificacaoLocalManager').then((m) => {
          void m.agendarRetencaoStreakDiario();
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [qc]);
  return null;
}

const LazyMediaPlayers = () => (
  <Suspense fallback={null}>
    <GlobalAudioaulasMiniPlayer />
    <GlobalAudiobookMiniPlayer />
    <GlobalResumoMiniPlayer />
    <ResumoLivroAudioSheet />
    <GlobalVideoaulaMiniPlayer />
    <AudiobookPlayerModal />
  </Suspense>
);



const App = () => (
  <ErrorBoundary>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister as any,
        maxAge: 24 * 60 * 60 * 1000,
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => {
            const k = q.queryKey?.[0];
            // Persistir dados baratos e áreas fundamentais (Modo Avião / Offline nativo)
            const offlineKeys = [
              'biblioteca-colecao', 
              'blog-posts', 
              'noticias'
            ];
            return typeof k === 'string' && offlineKeys.includes(k);
          },
        },
      }}
    >
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <ThemeProvider>
            <RecordingProvider>
              <UniversalMediaPlayerProvider>
                <TooltipProvider>
                  <SkipToContent />
                  <Sonner />

                  <Analytics />
                  <SpeedInsights />
                  <ScrollToTop />
                  <Suspense fallback={null}>
                    <AnalyticsDebugPanel />
                  </Suspense>

                  <OfflineStatusBadge />
                  <AppWarmupInitializer />
                  
                  <Suspense fallback={null}>
                    <OfflineWatcher />
                    <GlobalDelayedPrompts />
                    <GeofencePresenceBanner />
                    <ReminderInAppBanner />
                    <InAppPushPopup />
                    <HorusTakeoverNoticeDialog />
                  </Suspense>
                  <ForceUpdateWrapper />
                  {!Capacitor.isNativePlatform() && (
                    <Suspense fallback={null}>
                      <AppSplashScreen />
                    </Suspense>
                  )}
                  
                  <Suspense fallback={<div className="min-h-screen bg-[#0D0F12]" />}>
                    <AnimatedRoutes />
                  </Suspense>
                  <LazyMediaPlayers />
                  <BackToTop />
                  <Suspense fallback={null}>
                    <RouteInspectorBar />
                  </Suspense>
                </TooltipProvider>
              </UniversalMediaPlayerProvider>
            </RecordingProvider>
          </ThemeProvider>
        </AuthProvider>
      </Router>
    </PersistQueryClientProvider>
  </ErrorBoundary>
);

export default App;
