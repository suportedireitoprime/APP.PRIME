/**
 * Camada única de eventos do Direito Prime.
 * ------------------------------------------------------------
 * Um evento no código = quatro destinos:
 *   GA4 (web) · Meta Pixel + CAPI · Google Ads (conversões) · Firebase (nativo)
 * Além do registro em `app_events` (Supabase) para o painel administrativo.
 *
 * Nomes de evento seguem os recomendados pelo GA4; o mapeamento para os nomes
 * padrão do Meta e para os labels do Google Ads é feito aqui dentro.
 */
import { trackEvent } from "./analytics";
import { fbTrack, fbTrackCustom, fbSetUserData, type FbStandardEvent } from "./fbPixel";
import { adsConversion, setAdsUserData, type AdsConversionKey } from "./googleAds";
import { nativeLogEvent } from "./nativeAnalytics";
import { supabase } from "@/integrations/supabase/client";
import { PRECO_MENSAL, PRECO_ANUAL, PRECO_VITALICIO } from "./precos";

type Method = "email" | "google" | string;
type Channel = "app" | "horus" | "whatsapp";
type NarrKind = "boletim" | "blog" | "artigo" | "noticia";

export const CURRENCY = "BRL";

/** Valor de referência (receita anualizada) de cada plano, em BRL, alinhado à fonte única precos.ts. */
export const PLAN_VALUE: Record<string, number> = {
  mensal: PRECO_MENSAL,
  mensal_pix: PRECO_MENSAL,
  anual: PRECO_ANUAL,
  anual_parcelado: PRECO_ANUAL,
  anual_pix: PRECO_ANUAL,
  anual_regular_pix: PRECO_ANUAL,
  vitalicio: PRECO_VITALICIO,
  vitalicio_pix: PRECO_VITALICIO,
};

/** Planos oficiais padronizados: Mensal, Anual e Vitalício. */
const PLAN_VALUE_IOS: Record<string, number> = {};

export function planValue(plano?: string | null): number {
  if (!plano) return 0;
  const p = plano.toLowerCase().trim();
  if (p.includes("vitalicio") || p.includes("vitalício")) return PRECO_VITALICIO;
  if (p.includes("anual")) return PRECO_ANUAL;
  if (p.includes("mensal")) return PRECO_MENSAL;
  try {
    const isIOS =
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS && PLAN_VALUE_IOS[p] != null) return PLAN_VALUE_IOS[p];
  } catch { /* ignore */ }
  return PLAN_VALUE[p] ?? 0;
}

let dbEventQueue: Array<{
  event_name: string;
  metadata: Record<string, unknown>;
  created_at: string;
}> = [];
let dbFlushTimeout: any = null;

const URGENT_FUNNEL_EVENTS = new Set([
  'checkout_pix_gerado',
  'checkout_pix_pago',
  'checkout_cc_enviado',
  'checkout_cc_recusado',
  'checkout_cc_aprovado',
  'trial_click',
  'paywall_view',
  'assinatura_aberta',
  'purchase',
  'subscription_started',
  'begin_checkout',
  'sign_up',
  'login',
]);

async function flushDbEvents() {
  if (dbEventQueue.length === 0) return;
  const batch = [...dbEventQueue];
  dbEventQueue = [];
  try {
    const { data: sessData } = await supabase.auth.getSession();
    const user = sessData?.session?.user;
    if (!user) {
      // Usuário sem sessão ativa no momento: preserva os eventos mais recentes na fila para flush após login
      dbEventQueue = [...batch.slice(-20), ...dbEventQueue].slice(-30);
      return;
    }
    const payload = batch.map(ev => ({
      event_name: ev.event_name,
      user_id: user.id,
      email: user.email ?? null,
      metadata: (ev.metadata && typeof ev.metadata === 'object') ? ev.metadata : {},
      created_at: ev.created_at,
    }));
    const { error } = await supabase.from("app_events" as any).insert(payload);
    if (error) {
      console.warn('[telemetria] app_events insert:', error.message);
    }
  } catch (err) {
    console.warn('[telemetria] flushDbEvents erro:', err);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    void flushDbEvents();
  });

  // Flush automático quando a sessão é autenticada
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user && dbEventQueue.length > 0) {
      void flushDbEvents();
    }
  });
}

export async function logDb(event_name: string, metadata: Record<string, unknown> = {}) {
  try {
    dbEventQueue.push({
      event_name,
      metadata,
      created_at: new Date().toISOString(),
    });
    // Eventos do funil financeiro e autenticação são urgentes: flush imediato
    const isUrgent = URGENT_FUNNEL_EVENTS.has(event_name);
    if (isUrgent || dbEventQueue.length >= 5) {
      if (dbFlushTimeout) clearTimeout(dbFlushTimeout);
      dbFlushTimeout = null;
      void flushDbEvents();
    } else if (!dbFlushTimeout) {
      dbFlushTimeout = setTimeout(() => {
        dbFlushTimeout = null;
        void flushDbEvents();
      }, 3000);
    }
  } catch {
    /* silencioso: telemetria não deve quebrar UX */
  }
}

/**
 * Registra a entrada em uma área do app em `app_events`.
 *
 * O GA4/Firebase já recebia esses eventos, mas o painel administrativo lia de
 * `app_events` — por isso o funil de áreas aparecia vazio. Deduplicamos por
 * sessão para não inflar a tabela com remontagens de componente.
 */
export function logAreaEvent(event_name: string, metadata: Record<string, unknown> = {}) {
  try {
    const chave = `direitoprime:area-ev:${event_name}`;
    if (typeof window !== "undefined") {
      if (window.sessionStorage.getItem(chave)) return;
      window.sessionStorage.setItem(chave, "1");
    }
  } catch { /* storage bloqueado: registra mesmo assim */ }
  void logDb(event_name, metadata);
}

type Fanout = {
  /** nome GA4 (recomendado quando existir) */
  ga: string;
  /** evento padrão do Meta; `custom:<nome>` para trackCustom */
  meta?: FbStandardEvent | `custom:${string}`;
  /** chave da conversão do Google Ads */
  ads?: AdsConversionKey;
  params?: Record<string, any>;
  /** também grava em app_events */
  db?: boolean;
};

function fanout({ ga, meta, ads, params = {}, db }: Fanout) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  trackEvent(ga, clean);
  void nativeLogEvent(ga, clean);
  if (meta) {
    if (meta.startsWith("custom:")) fbTrackCustom(meta.slice(7), clean);
    else fbTrack(meta as FbStandardEvent, clean);
  }
  if (ads) {
    adsConversion(ads, {
      value: typeof clean.value === "number" ? clean.value : undefined,
      currency: (clean.currency as string) ?? CURRENCY,
      transaction_id: clean.transaction_id as string | undefined,
    });
  }
  if (db) void logDb(ga, clean);
}

/** Identificação do usuário para Advanced Matching / Enhanced Conversions. */
export function identifyUser(u: { id?: string | null; email?: string | null; phone?: string | null }) {
  fbSetUserData({ email: u.email, phone: u.phone, externalId: u.id });
  setAdsUserData({ email: u.email, phone: u.phone });
}

const notifiedSignupsInSession = new Set<string>();

export const appEvents = {
  // ---- autenticação ----
  login: (method: Method) =>
    fanout({ ga: "login", meta: "custom:Login", params: { method }, db: true }),

  signUp: (method: Method, extra?: { userId?: string; email?: string; name?: string }) => {
    fanout({
      ga: "sign_up",
      meta: "CompleteRegistration",
      ads: "sign_up",
      params: { method, content_name: "Cadastro Direito Prime" },
      db: true,
    });
    // Notificação automática ao Administrador via Horus WhatsApp (com guarda de sessão)
    try {
      const dispatchNotify = (uid?: string | null, uemail?: string | null, fallbackName?: string | null) => {
        const cleanUid = uid?.trim() || "";
        const cleanEmail = uemail?.trim().toLowerCase() || "";
        const dedupKey = cleanUid || cleanEmail;
        if (!dedupKey || notifiedSignupsInSession.has(dedupKey)) return;
        notifiedSignupsInSession.add(dedupKey);
        if (cleanUid) notifiedSignupsInSession.add(cleanUid);
        if (cleanEmail) notifiedSignupsInSession.add(cleanEmail);

        void supabase.functions.invoke('horus/notify-admin', {
          body: {
            action: 'notify_signup',
            user_id: cleanUid || undefined,
            email: cleanEmail || undefined,
            method,
            name: extra?.name || fallbackName || undefined,
          }
        }).catch((err) => console.warn('[appEvents] Falha ao notificar Horus:', err));
      };

      if (extra?.userId || extra?.email) {
        dispatchNotify(extra.userId, extra.email, extra.name);
      } else {
        supabase.auth.getSession().then(({ data: { session } }) => {
          dispatchNotify(
            session?.user?.id,
            session?.user?.email,
            session?.user?.user_metadata?.full_name || session?.user?.user_metadata?.name,
          );
        });
      }
    } catch {}
  },

  logout: () => fanout({ ga: "logout" }),

  // ---- busca ----
  search: (termo: string, resultados?: number) =>
    fanout({
      ga: "search",
      meta: "Search",
      params: { search_term: termo, search_string: termo, results: resultados },
    }),

  // ---- conteúdo ----
  viewArtigo: (p: { tabela?: string | null; numero?: string | null }) =>
    fanout({
      ga: "view_artigo",
      meta: "ViewContent",
      params: {
        content_type: "artigo",
        content_ids: [`${p.tabela ?? ""}-${p.numero ?? ""}`],
        tabela: p.tabela ?? "",
        numero: p.numero ?? "",
      },
    }),

  favoritarArtigo: (p: { tabela?: string | null; numero?: string | null; on: boolean }) =>
    fanout({
      ga: p.on ? "favoritar_artigo" : "desfavoritar_artigo",
      meta: p.on ? "AddToWishlist" : undefined,
      params: { content_type: "artigo", tabela: p.tabela ?? "", numero: p.numero ?? "" },
    }),

  abrirBlog: (p: { post_id: string; titulo?: string }) =>
    fanout({
      ga: "abrir_blog",
      meta: "ViewContent",
      params: { content_type: "blog", content_ids: [p.post_id], titulo: p.titulo ?? "" },
    }),

  abrirBoletim: (p: { boletim_id: string; tipo?: string }) =>
    fanout({
      ga: "abrir_boletim",
      meta: "ViewContent",
      params: { content_type: "boletim", content_ids: [p.boletim_id], tipo: p.tipo ?? "" },
    }),

  abrirNoticia: (p: { noticia_id: string }) =>
    fanout({
      ga: "abrir_noticia",
      meta: "ViewContent",
      params: { content_type: "noticia", content_ids: [p.noticia_id] },
    }),

  // ---- áudio / narração ----
  playNarracao: (p: { kind: NarrKind; id?: string }) =>
    fanout({ ga: "play_narracao", params: { kind: p.kind, id: p.id ?? "" } }),

  completeNarracao: (p: { kind: NarrKind; id?: string }) =>
    fanout({ ga: "complete_narracao", params: { kind: p.kind, id: p.id ?? "" } }),

  // ---- Horus / mentor ----
  horusMensagem: (p: { channel: Channel; tem_anexo?: boolean }) =>
    fanout({
      ga: "horus_mensagem",
      meta: "custom:HorusMensagem",
      params: { channel: p.channel, tem_anexo: p.tem_anexo ? 1 : 0 },
    }),

  // ---- push ----
  pushClick: (p: { campaign_id: string }) =>
    fanout({ ga: "push_click", params: { campaign_id: p.campaign_id } }),

  // ---- funil de receita ----
  /** Usuário abriu a tela de planos. */
  verPlanos: () => {
    fanout({
      ga: "view_item_list",
      meta: "ViewContent",
      params: { item_list_name: "planos", content_type: "product", content_category: "assinatura" },
      db: true,
    });
    void logDb("assinatura_aberta");
  },

  /** Usuário selecionou um plano específico. */
  verPlano: (p: { plano: string }) =>
    fanout({
      ga: "view_item",
      meta: "ViewContent",
      params: {
        content_type: "product",
        content_ids: [p.plano],
        value: planValue(p.plano),
        currency: CURRENCY,
        items: [{ item_id: p.plano, item_name: `Premium ${p.plano}`, price: planValue(p.plano) }],
      },
    }),

  /** Clicou em assinar / iniciou checkout. */
  assinaturaIniciada: (p: { plano: string; metodo?: string }) => {
    fanout({
      ga: "begin_checkout",
      meta: "InitiateCheckout",
      ads: "begin_checkout",
      params: {
        content_ids: [p.plano],
        content_type: "product",
        plano: p.plano,
        metodo: p.metodo,
        value: planValue(p.plano),
        currency: CURRENCY,
        num_items: 1,
        items: [{ item_id: p.plano, item_name: `Premium ${p.plano}`, price: planValue(p.plano) }],
      },
      db: true,
    });
    void logDb("trial_click", { plano: p.plano, metodo: p.metodo });
  },

  /** Começou o período de teste grátis. */
  trialIniciado: (p: { plano: string; dias?: number }) =>
    fanout({
      ga: "start_trial",
      meta: "StartTrial",
      ads: "start_trial",
      params: {
        plano: p.plano,
        predicted_ltv: planValue(p.plano),
        value: 0,
        currency: CURRENCY,
        dias: p.dias,
      },
      db: true,
    }),

  /** Assinatura confirmada — conversão principal. */
  assinaturaAtivada: (p: { plano?: string | null; source?: string | null; transaction_id?: string | null }) => {
    const value = planValue(p.plano);
    const transaction_id = p.transaction_id ?? `${p.plano ?? "premium"}-${Date.now()}`;
    
    // Normaliza o nome do plano para o Analytics ficar mais limpo
    const rawPlano = (p.plano ?? "").toLowerCase();
    let cleanName = "Premium";
    if (rawPlano.includes("vitalicio") || rawPlano.includes("vitalício")) cleanName = "Premium Vitalício";
    else if (rawPlano.includes("anual")) cleanName = "Premium Anual";
    else if (rawPlano.includes("mensal")) cleanName = "Premium Mensal";
    else if (rawPlano.includes("teste") || rawPlano.includes("trial") || rawPlano.includes("dias")) cleanName = "Premium Teste";
    else cleanName = `Premium ${rawPlano}`;

    fanout({
      ga: "purchase",
      meta: "Purchase",
      ads: "purchase",
      params: {
        transaction_id,
        value,
        currency: CURRENCY,
        content_ids: [p.plano ?? "premium"],
        content_type: "product",
        plano: p.plano ?? "",
        source: p.source ?? "",
        items: [{ item_id: p.plano ?? "premium", item_name: cleanName, price: value, quantity: 1 }],
      },
      db: true,
    });
    // Assinatura recorrente também é um Subscribe para o Meta.
    fbTrack("Subscribe", { value, currency: CURRENCY, predicted_ltv: value, plano: p.plano ?? "" });
  },
};
