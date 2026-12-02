import type { CapacitorConfig } from '@capacitor/cli';

const GOOGLE_WEB_CLIENT_ID = process.env.GOOGLE_WEB_CLIENT_ID || '1099228641135-ercuuds9lvrgel1ilgne82fssucltacv.apps.googleusercontent.com';
const CAPACITOR_SERVER_URL = process.env.CAPACITOR_SERVER_URL?.trim();
// OAuth Android atual no google-services.json:
// 833040915353-gkvhq1b2f4d1aou1mkd1nshhlubgvrdk.apps.googleusercontent.com

const config: CapacitorConfig = {
  // NÃO trocar: este appId é o applicationId do app publicado na Play Store.
  // O bundle ID do iOS é sobrescrito no workflow via secret APPLE_BUNDLE_ID
  // (br.com.direito.app), então mudar aqui quebraria a atualização no Android.
  appId: 'br.com.app.gpu2675756.gpu0e7509bfb7bde52aef412888bb17a456',
  appName: 'Estudos Jurídicos',
  webDir: 'dist',
  // ⚡ Live-reload opcional via env: CAPACITOR_SERVER_URL=http://localhost:8080 (USB com adb reverse)
  // ou http://10.0.2.2:8080 (emulador). Em release, permanece indefinido para usar `dist/` embutido.
  ...(CAPACITOR_SERVER_URL
    ? {
        server: {
          url: CAPACITOR_SERVER_URL,
          cleartext: CAPACITOR_SERVER_URL.startsWith('http://'),
        },
      }
    : {}),
  android: {
    // allowMixedContent removido — hardening. Todas as chamadas usam HTTPS.
    // Debug do WebView desabilitado em release (evita inspeção via chrome://inspect
    // por qualquer USB conectado no aparelho do usuário).
    webContentsDebuggingEnabled: Boolean(CAPACITOR_SERVER_URL),
    // 🔗 Deep Links / App Links — permite abrir o app direto de:
    //   - estudosjuridicos://lei/cf88/art-5 (esquema legado: direitoprime://)
    //   - br.com.app.gpu2675756.gpu0e7509bfb7bde52aef412888bb17a456://qualquer-caminho
    // Para App Links verificados, hospedar /.well-known/assetlinks.json no domínio
    // com o SHA-256 da chave de assinatura de release.
    // Os <intent-filter> concretos vivem no workflow build-android.yml (steps
    // "Add OAuth deep link", "Add direitoprime:// deep link scheme", "Add Share
    // Target and verified App Links"). Aqui só documentamos.
  },
  experimental: {
    ios: {
      spm: {
        packageOptions: {
          // Evita colisão de identidade SwiftPM com @capacitor/app (ambos viram "app").
          '@capacitor-firebase/app': { symlink: true },
          '@capacitor-firebase/crashlytics': { symlink: true },
        },
      },
    },
  },
  plugins: {
    SplashScreen: {
      // Configuramos para não fechar sozinho. O hook useHideSplashScreen 
      // vai fechar o splash nativo assim que o React estiver montado,
      // prevenindo a tela preta entre o splash nativo e o CustomSplashScreen.
      // (Atualizado: Agora a animação é 100% nativa, então desabilitamos a splash
      // padrão do Capacitor para não conflitar com a nossa View Injetada)
      launchShowDuration: 0,
      launchFadeOutDuration: 300,
      launchAutoHide: true,
      backgroundColor: '#0D0D0D',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    Preferences: {
      group: 'group.br.com.direito.app'
    },
    // StatusBar plugin REMOVIDO: chamava Window.setStatusBarColor no <init>,
    // API descontinuada no Android 15. Edge-to-edge é feito na MainActivity
    // com androidx.activity.EdgeToEdge.enable() + injeção de --sai-* via
    // OnApplyWindowInsetsListener; o CSS respeita env(safe-area-inset-*).
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'notification_icon',
      iconColor: '#c9a84c',
    },
    MediaSession: {
      foregroundService: 'playback',
    },
    Keyboard: {
      // Usando 'body' para garantir que o teclado comprima a WebView, empurrando
      // componentes como inputs de chat para cima, sem os sobrepor.
      resize: 'body',
    },
    // Edge-to-edge / safe-area (Android 15+ / SDK 35+):
    // O @capacitor-community/safe-area popula env(safe-area-inset-*) e
    // --safe-area-inset-* no :root automaticamente. O CapacitorSystemBars
    // precisa ficar OFF pra não conflitar.
    PrivacyScreen: {
      enable: false,
    },
    SystemBars: {
      insetsHandling: 'disable',
    },
    // Prefetch nativo em background desativado: o prefetch em foreground
    // continua ativo via idle callback.

    GoogleAuth: {
      // Mantido como fallback caso o Credential Manager (SocialLogin) falhe.
      // Supabase valida o idToken pelo Client ID Web — todos os campos usam o Web.
      scopes: ['profile', 'email'],
      clientId: GOOGLE_WEB_CLIENT_ID,
      androidClientId: GOOGLE_WEB_CLIENT_ID,
      serverClientId: GOOGLE_WEB_CLIENT_ID,
      // forceCodeForRefreshToken removido: causava o prompt "fazendo login
      // novamente" a cada login e às vezes suprimia o idToken.
    },

    // SocialLogin (Credential Manager) REMOVIDO: o bottom sheet do Credential
    // Manager oferecia salvar a credencial com biometria e o dialog do sistema
    // herdava o windowBackground amarelo do splash. Login social agora vai só
    // pelo GoogleAuth (Android) e pelo fluxo OAuth via Browser (iOS/Apple).

    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com', 'apple.com'],
    },
    CapacitorUpdater: {
      autoUpdate: false,
    },
  },
};

export default config;
