import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { isAdminEmail } from '@/lib/adminEmails';
import { getDevSimulatedSubscriptionState, DEV_SIMULATION_EVENT } from '@/lib/devSimulation';

export interface SubscriptionState {
  isPremium: boolean;
  loading: boolean;
  plano: string | null;
  expiresAt: string | null;
  startedAt: string | null;
  source: 'play' | 'apple' | 'asaas' | null;
  status: string | null;
  isAdminOverride: boolean;
  isTrial: boolean;
  isTrialExpired: boolean;
  trialExpiresAt: string | null;
  trialRemainingMs: number;
  refresh: () => void;
}

export const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias de degustação completa

export function calcTrial(createdAt?: string | null) {
  if (!createdAt) {
    return { inTrial: false, trialExpired: false, trialExpiresAt: null, trialRemainingMs: 0 };
  }
  const createdTime = new Date(createdAt).getTime();
  if (isNaN(createdTime)) {
    return { inTrial: false, trialExpired: false, trialExpiresAt: null, trialRemainingMs: 0 };
  }
  const trialEndTime = createdTime + TRIAL_DURATION_MS;
  const now = Date.now();
  const trialExpiresAt = new Date(trialEndTime).toISOString();
  if (now < trialEndTime) {
    return {
      inTrial: true,
      trialExpired: false,
      trialExpiresAt,
      trialRemainingMs: Math.max(0, trialEndTime - now),
    };
  }
  return {
    inTrial: false,
    trialExpired: true,
    trialExpiresAt,
    trialRemainingMs: 0,
  };
}

// Evita repetir o resgate de assinatura legada a cada montagem do hook.
// Persiste entre reloads via localStorage para não disparar RPC desnecessário.
const claimedOnce = new Set<string>();
try {
  const _claimed = localStorage.getItem('direitoprime:legacy_claimed');
  if (_claimed) JSON.parse(_claimed).forEach((id: string) => claimedOnce.add(id));
} catch { /* ignore */ }

// Cache compartilhado em memória para eliminar waterfalls e checagens redundantes a cada rota
interface CachedSubEntry {
  timestamp: number;
  data: Omit<SubscriptionState, 'refresh'>;
}
const subMemoryCache = new Map<string, CachedSubEntry>();
const inflightFetches = new Map<string, Promise<boolean>>();
const SUB_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutos de validade em memória
export const SUBSCRIPTION_UPDATED_EVENT = 'direitoprime:subscription-updated';

/** Limpa caches em memória/localStorage e força revalidação imediata em todos os useSubscription() montados. */
export function notifySubscriptionUpdated(userId?: string) {
  if (userId) {
    subMemoryCache.delete(userId);
    inflightFetches.delete(userId);
  } else {
    subMemoryCache.clear();
    inflightFetches.clear();
  }
  if (typeof window !== 'undefined') {
    try {
      if (userId) {
        window.localStorage.removeItem(`direitoprime:sub:${userId}`);
      } else {
        Object.keys(window.localStorage).forEach((k) => {
          if (k.startsWith('direitoprime:sub:')) window.localStorage.removeItem(k);
        });
      }
    } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent(SUBSCRIPTION_UPDATED_EVENT));
  }
}

const ACTIVE_STATUSES = [
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
] as const;

// Data de corte oficial: qualquer assinatura anual adquirida antes de 10/11/2026 é tratada como vitalícia
export const CUTOFF_ANUAL_ISO = '2026-11-10T00:00:00.000Z';
export const CUTOFF_ANUAL_MS = new Date(CUTOFF_ANUAL_ISO).getTime();

export function isAnualAntigo(
  planoOrProduct?: string | null,
  startedAt?: string | null,
  expiresAt?: string | null,
  createdAt?: string | null
): boolean {
  if (!planoOrProduct) return false;
  const p = planoOrProduct.toLowerCase();
  const isAnual = p.includes('anual') || p.includes('yearly') || p.includes('year');
  if (!isAnual) return false;

  // Se já é explicitamente vitalício
  if (p.includes('vitalicio') || p.includes('vitalício')) return false;

  // Se é mensal ou semestral, nunca é anual antigo
  if (p.includes('mensal') || p.includes('month') || p.includes('semestral')) return false;

  // 1. Data de início ou criação da assinatura
  const startRaw = startedAt || createdAt;
  const startTime = startRaw ? new Date(startRaw).getTime() : 0;
  if (startTime > 0) {
    // Adquirido antes do corte -> Antigo (vira vitalício)
    // Adquirido a partir do corte -> Novo (NÃO é antigo, vigência de 1 ano normal)
    return startTime < CUTOFF_ANUAL_MS;
  }

  // 2. Fallback: avaliado somente se started_at e created_at não estão disponíveis
  const expTime = expiresAt ? new Date(expiresAt).getTime() : 0;
  if (expTime > 0) {
    // Se a expiração estiver registrada antes de 1 ano a contar de 10/11/2026 (ou seja, expiraria antes de 10/11/2027)
    return expTime < new Date('2027-11-10T00:00:00.000Z').getTime();
  }

  // 3. Sem nenhuma data registrada, registros pré-existentes são tratados como legados
  return true;
}

interface Options {
  /** Se true, faz polling curto (6× a cada 1s) até detectar Premium. Usar logo após uma compra. */
  pollOnMount?: boolean;
}

export function useSubscription(options: Options = {}): SubscriptionState {
  const { pollOnMount = false } = options;
  const { user } = useAuth();
  // Snapshot offline: hidrata imediatamente do cache local para não travar telas
  // premium quando o dispositivo está sem rede.
  const cacheKey = user ? `direitoprime:sub:${user.id}` : null;
  const emailLower = (user?.email || '').toLowerCase();
  const [state, setState] = useState<Omit<SubscriptionState, 'refresh'>>(() => {
    const devSub = getDevSimulatedSubscriptionState(emailLower);
    if (devSub) {
      return devSub;
    }
    // 1. Memória imediata (0ms)
    if (user && subMemoryCache.has(user.id)) {
      const mem = subMemoryCache.get(user.id)!;
      if (Date.now() - mem.timestamp < SUB_CACHE_TTL_MS) {
        return mem.data;
      }
    }
    // 2. LocalStorage (offline)
    if (cacheKey && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const cached = JSON.parse(raw);
          const isTooOld = Date.now() - (cached.__cache_timestamp || 0) > 48 * 60 * 60 * 1000;
          const isExpiredTrial = cached.isTrial && cached.expiresAt && new Date(cached.expiresAt).getTime() <= Date.now();
          if (!isTooOld && !isExpiredTrial) {
            return {
              ...cached,
              loading: true,
              isTrialExpired: cached.isTrialExpired ?? false,
              trialExpiresAt: cached.trialExpiresAt ?? cached.expiresAt ?? null,
              trialRemainingMs: cached.trialRemainingMs ?? 0,
            };
          } else {
            localStorage.removeItem(cacheKey);
          }
        }
      } catch { /* ignore */ }
    }
    const isKnownPaidGlobal = typeof localStorage !== 'undefined' && localStorage.getItem('direitoprime:last_user_is_paid') === 'true';
    if (isKnownPaidGlobal) {
      return {
        isPremium: true,
        loading: true,
        plano: 'vitalicio',
        expiresAt: null,
        startedAt: null,
        source: null,
        status: 'ACTIVE',
        isAdminOverride: false,
        isTrial: false,
        isTrialExpired: false,
        trialExpiresAt: null,
        trialRemainingMs: 0,
      };
    }
    const cachedCreatedAt = user?.created_at || (user?.id && typeof localStorage !== 'undefined' ? localStorage.getItem(`direitoprime:user_created_at:${user.id}`) : null);
    const initialTrial = calcTrial(cachedCreatedAt);
    return {
      isPremium: initialTrial.inTrial,
      loading: true,
      plano: initialTrial.inTrial ? 'trial_3dias' : null,
      expiresAt: initialTrial.trialExpiresAt,
      startedAt: cachedCreatedAt ?? null,
      source: null,
      status: initialTrial.inTrial ? 'TRIAL_ACTIVE' : (initialTrial.trialExpired ? 'TRIAL_EXPIRED' : null),
      isAdminOverride: false,
      isTrial: initialTrial.inTrial,
      isTrialExpired: initialTrial.trialExpired,
      trialExpiresAt: initialTrial.trialExpiresAt,
      trialRemainingMs: initialTrial.trialRemainingMs,
    };
  });
  const persist = useCallback((s: Omit<SubscriptionState, 'refresh'>) => {
    setState(s);
    if (user) {
      subMemoryCache.set(user.id, { timestamp: Date.now(), data: s });
    }
    if (typeof localStorage !== 'undefined') {
      if (s.isPremium && !s.isTrial) {
        try { localStorage.setItem('direitoprime:last_user_is_paid', 'true'); } catch {}
      } else if (!s.isPremium && !s.loading) {
        try { localStorage.removeItem('direitoprime:last_user_is_paid'); } catch {}
      }
      if (cacheKey) {
        try { localStorage.setItem(cacheKey, JSON.stringify({ ...s, loading: false, __cache_timestamp: Date.now() })); } catch { /* ignore */ }
      }
    }
  }, [cacheKey, user]);
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => {
    if (user) {
      subMemoryCache.delete(user.id);
      inflightFetches.delete(user.id);
    }
    setNonce(n => n + 1);
  }, [user]);
  const pollActivated = useRef(false);

  useEffect(() => {
    if (!user) {
      setState({
        isPremium: false,
        loading: false,
        plano: null,
        expiresAt: null,
        startedAt: null,
        source: null,
        status: null,
        isAdminOverride: false,
        isTrial: false,
        isTrialExpired: false,
        trialExpiresAt: null,
        trialRemainingMs: 0,
      });
      return;
    }
    // Atalho instantâneo (0ms) para administradores / Modo Dev
    const devSub = getDevSimulatedSubscriptionState(user.email);
    if (devSub) {
      persist(devSub);
      return;
    }
    // Se já temos cache fresco em memória e não é polling forçado pós-compra nem refresh explícito, reutiliza sem fazer 5 queries
    if (!pollOnMount && nonce === 0 && subMemoryCache.has(user.id)) {
      const mem = subMemoryCache.get(user.id)!;
      if (Date.now() - mem.timestamp < SUB_CACHE_TTL_MS) {
        setState(mem.data);
        return;
      }
    }
    // Offline: mantém o snapshot em cache (já hidratado no useState), mas
    // valida estritamente a expiração do trial para evitar bypass desligando a rede (Item 32).
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setState(prev => {
        if (prev.isTrial && prev.expiresAt) {
          const expiresMs = new Date(prev.expiresAt).getTime();
          const nowMs = Date.now();
          let maxKnownTime = nowMs;
          try {
            const saved = localStorage.getItem('direitoprime:time:max');
            if (saved) maxKnownTime = Math.max(nowMs, Number(saved));
          } catch {}

          if (nowMs >= expiresMs || maxKnownTime >= expiresMs) {
            return {
              ...prev,
              isPremium: false,
              loading: false,
              plano: null,
              isTrial: false,
              status: 'EXPIRED',
            };
          }
        }
        return { ...prev, loading: false };
      });
      return;
    }
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    let errorRetries = 0;

    const fetchOnce = async (skipStoreSync = false): Promise<boolean> => {
      try {
        const nowIso = new Date().toISOString();
        const graceIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        // 1. Paralelizar a busca de cancelamentos e das assinaturas ativas em todas as lojas
        // Inclui legacy_subscribers no lote para evitar round-trip sequencial no fallback is_premium
        const _t0 = performance.now();
        const [cancelRes, playRes, appleRes, legadoRes, profileRes, legacyFallbackRes] = await Promise.all([
          supabase.from('assinatura_cancelamentos' as any).select('canceled_at').eq('user_id', user.id).maybeSingle(),
          supabase.from('play_subscriptions').select('product_id, status, expires_at, created_at').eq('user_id', user.id).in('status', ACTIVE_STATUSES).or(`expires_at.is.null,expires_at.gt.${graceIso}`).order('expires_at', { ascending: false }).limit(1).maybeSingle(),
          supabase.from('apple_subscriptions').select('product_id, status, expires_at, start_time, created_at').eq('user_id', user.id).in('status', ['active', 'in_grace']).or(`expires_at.is.null,expires_at.gt.${graceIso}`).order('expires_at', { ascending: false }).limit(1).maybeSingle(),
          supabase.from('asaas_subscriptions' as any).select('plano, status, expires_at, started_at, created_at').eq('user_id', user.id).in('status', ['ACTIVE', 'ACTIVE_GRACE', 'CANCELED']).or(`expires_at.is.null,expires_at.gt.${graceIso}`).limit(1).maybeSingle(),
          supabase.from('profiles').select('is_premium, created_at').eq('id', user.id).maybeSingle(),
          supabase.from('legacy_subscribers' as any).select('tipo, expires_at, created_at').or(`claimed_user_id.eq.${user.id},email.ilike.${user.email || ''}`).limit(1).maybeSingle(),
        ]);
        console.log(`[useSubscription] queries paralelas: ${(performance.now() - _t0).toFixed(0)}ms`);

        if (cancelled) return true;

        // Falha de rede/consulta nas fontes principais: nunca rebaixar para gratuito por erro.
        if ((legadoRes as any).error || (profileRes as any).error) {
          throw (legadoRes as any).error || (profileRes as any).error;
        }

        // 2. Atalho incondicional para administradores / Modo Dev
        const email = (user.email || '').toLowerCase();
        const devSub = getDevSimulatedSubscriptionState(email);
        if (devSub) {
          persist(devSub);
          return true;
        }

        // 3. Avaliar as respostas em ordem de prioridade (Lojas primeiro: Play Store, Apple, Asaas - Item 28)
        if (playRes.data) {
          const isAntigo = isAnualAntigo(playRes.data.product_id, null, playRes.data.expires_at, (playRes.data as any).created_at);
          persist({
            isPremium: true, loading: false,
            plano: isAntigo ? 'vitalicio' : playRes.data.product_id,
            expiresAt: isAntigo ? null : playRes.data.expires_at,
            startedAt: null, source: 'play',
            status: isAntigo ? 'ACTIVE' : (playRes.data.status as string),
            isAdminOverride: false, isTrial: false,
            isTrialExpired: false, trialExpiresAt: null, trialRemainingMs: 0,
          });
          return true;
        }

        if (appleRes.data) {
          const isAntigo = isAnualAntigo(appleRes.data.product_id, appleRes.data.start_time, appleRes.data.expires_at, (appleRes.data as any).created_at);
          persist({
            isPremium: true, loading: false,
            plano: isAntigo ? 'vitalicio' : appleRes.data.product_id,
            expiresAt: isAntigo ? null : appleRes.data.expires_at,
            startedAt: appleRes.data.start_time, source: 'apple',
            status: isAntigo ? 'ACTIVE' : (appleRes.data.status as string),
            isAdminOverride: false, isTrial: false,
            isTrialExpired: false, trialExpiresAt: null, trialRemainingMs: 0,
          });
          return true;
        }

        if (legadoRes.data) {
          const l = legadoRes.data as any;
          const isAntigo = isAnualAntigo(l.plano, l.started_at, l.expires_at, l.created_at);
          const hasExpired = l.expires_at ? new Date(l.expires_at).getTime() < Date.now() : false;
          if (!hasExpired || isAntigo) {
            persist({
              isPremium: true, loading: false,
              plano: isAntigo ? 'vitalicio' : l.plano,
              expiresAt: isAntigo ? null : l.expires_at,
              startedAt: l.started_at, source: 'asaas',
              status: isAntigo ? 'ACTIVE' : l.status,
              isAdminOverride: false, isTrial: false,
              isTrialExpired: false, trialExpiresAt: null, trialRemainingMs: 0,
            });
            return true;
          }
        }

        // 3.1. Fallback de Segurança Máxima: se profiles.is_premium for true, garante que o usuário nunca seja bloqueado
        // Usa legacyFallbackRes já buscado em paralelo (sem round-trip extra)
        if (profileRes.data?.is_premium) {
          const legacyRow = legacyFallbackRes.data as any;
          const planoFallback = legacyRow?.tipo || 'anual';
          const isAntigo = isAnualAntigo(planoFallback, legacyRow?.created_at, legacyRow?.expires_at, legacyRow?.created_at);
          persist({
            isPremium: true, loading: false,
            plano: isAntigo ? 'vitalicio' : planoFallback,
            expiresAt: isAntigo ? null : (legacyRow?.expires_at ?? null),
            startedAt: legacyRow?.created_at ?? null, source: 'asaas',
            status: 'ACTIVE', isAdminOverride: false, isTrial: false,
            isTrialExpired: false, trialExpiresAt: null, trialRemainingMs: 0,
          });
          return true;
        }

        const userCreatedAt = user.created_at || (profileRes.data as any)?.created_at;
        if (userCreatedAt && typeof localStorage !== 'undefined' && user?.id) {
          try { localStorage.setItem(`direitoprime:user_created_at:${user.id}`, userCreatedAt); } catch {}
        }
        const trial = calcTrial(userCreatedAt);

        // Usuário com cancelamento ativo
        if (cancelRes.data) {
          persist({
            isPremium: trial.inTrial,
            loading: false,
            plano: trial.inTrial ? 'trial_3dias' : null,
            expiresAt: trial.trialExpiresAt,
            startedAt: userCreatedAt ?? null,
            source: null,
            status: 'CANCELED',
            isAdminOverride: false,
            isTrial: trial.inTrial,
            isTrialExpired: trial.trialExpired,
            trialExpiresAt: trial.trialExpiresAt,
            trialRemainingMs: trial.trialRemainingMs,
          });
          return trial.inTrial;
        }

        // 4. Sem plano: tenta resgatar (1× por sessão) uma assinatura do app antigo
        // claimedOnce persiste em localStorage para evitar RPC repetido entre reloads
        if (!skipStoreSync && !claimedOnce.has(user.id)) {
          claimedOnce.add(user.id);
          try { localStorage.setItem('direitoprime:legacy_claimed', JSON.stringify([...claimedOnce])); } catch {}
          try {
            const { data: claimed } = await supabase.rpc('claim_my_legacy_subscription' as any);
            if (cancelled) return true;
            if (claimed === true) return fetchOnce(true);
          } catch { /* ignore */ }
        }

        // 5. Nada no banco: antes de rebaixar para gratuito, revalida em silêncio compras offline da loja
        if (!skipStoreSync) {
          try {
            const { isBillingAvailable, syncEntitlements } = await import('@/lib/billing');
            if (isBillingAvailable()) {
              const synced = await syncEntitlements();
              if (synced > 0) return fetchOnce(true);
            }
          } catch { /* ignore */ }
        }

        // 6. Teste Grátis de 3 Dias (Degustação Total) ou Pós-Trial Limitado
        if (trial.inTrial) {
          persist({
            isPremium: true,
            loading: false,
            plano: 'trial_3dias',
            expiresAt: trial.trialExpiresAt,
            startedAt: userCreatedAt ?? null,
            source: null,
            status: 'TRIAL_ACTIVE',
            isAdminOverride: false,
            isTrial: true,
            isTrialExpired: false,
            trialExpiresAt: trial.trialExpiresAt,
            trialRemainingMs: trial.trialRemainingMs,
          });
          return true;
        }

        persist({
          isPremium: false,
          loading: false,
          plano: null,
          expiresAt: null,
          startedAt: userCreatedAt ?? null,
          source: null,
          status: trial.trialExpired ? 'TRIAL_EXPIRED' : 'FREE',
          isAdminOverride: false,
          isTrial: false,
          isTrialExpired: trial.trialExpired,
          trialExpiresAt: trial.trialExpiresAt,
          trialRemainingMs: 0,
        });
        return false;

      } catch (err) {
        // Erro: mantém o último estado conhecido. Se ainda não sabemos se é assinante,
        // continua "carregando" e tenta de novo, para não mandar assinantes ao checkout.
        errorRetries += 1;
        if (errorRetries <= 3 && !cancelled) {
          setState(prev => (prev.isPremium ? { ...prev, loading: false } : { ...prev, loading: true }));
          await new Promise(r => setTimeout(r, 1500 * errorRetries));
          if (!cancelled) return fetchOnce(skipStoreSync);
        }
        setState(prev => ({ ...prev, loading: false }));
        return true;
      }
    };

    void (async () => {
      try {
        let found = false;
        if (inflightFetches.has(user.id)) {
          found = await inflightFetches.get(user.id)!;
          if (cancelled) return;
          if (subMemoryCache.has(user.id)) {
            setState(subMemoryCache.get(user.id)!.data);
          } else {
            // Fallback safety just in case cache wasn't populated
            setState(prev => ({ ...prev, loading: false }));
          }
        } else {
          const fetchPromise = fetchOnce();
          inflightFetches.set(user.id, fetchPromise);
          try {
            found = await fetchPromise;
          } finally {
            inflightFetches.delete(user.id);
          }
        }
        if (cancelled) return;
        // Polling curto para cobrir latência entre validate-purchase e leitura
        if (!found && pollOnMount && !pollActivated.current) {
          pollActivated.current = true;
          const tick = async () => {
            if (cancelled) return;
            attempts += 1;
            const ok = await fetchOnce();
            if (!ok && attempts < 6 && !cancelled) {
              pollTimer = setTimeout(() => void tick().catch(console.error), 1000);
            }
          };
          pollTimer = setTimeout(() => void tick().catch(console.error), 1000);
        }
      } catch (err) {
        console.error('Erro não tratado no fetch de subscription:', err);
      }
    })();

    // Realtime: escuta reativa estrita em profiles (tabela mestre com PK id) para revalidar assinatura
    // Canal determinístico por usuário para evitar duplicação e flood no Supabase
    let channel: any = null;
    try {
      const channelId = `sub-profiles-${user.id}`;
      channel = supabase
        .channel(channelId)
        .on(
          'postgres_changes' as any, 
          { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, 
          () => { void fetchOnce(); }
        )
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.debug('[useSubscription] Realtime fallback para polling:', status);
            if (channel) {
              try { void supabase.removeChannel(channel); } catch {}
              channel = null;
            }
          }
        });
    } catch (realtimeErr) {
      console.warn('[useSubscription] Falha segura ao conectar canal Realtime:', realtimeErr);
    }

    // Ao voltar do segundo plano: revalida com a loja e reconsulta. Cobre
    // renovações e o caso de concluir a compra fora do app.
    let removeAppListener: (() => void) | null = null;
    void (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform()) return;
        const { App } = await import('@capacitor/app');
        const handle = await App.addListener('appStateChange', async ({ isActive }) => {
          if (!isActive || cancelled) return;
          try {
            const { syncEntitlements } = await import('@/lib/billing');
            await syncEntitlements();
          } catch { /* ignore */ }
          if (!cancelled) void fetchOnce(true).catch(console.error);
        });
        removeAppListener = () => { handle.remove(); };
      } catch { /* plugin ausente: ignora */ }
    })().catch(console.error);

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (removeAppListener) removeAppListener();
      if (channel) {
        try {
          void supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, [user, nonce, pollOnMount]);

  // Atualização reativa instantânea (0ms) ao alternar perfil no Simulador de Desenvolvedor
  useEffect(() => {
    const handleDevChange = () => {
      if (user) {
        subMemoryCache.delete(user.id);
        inflightFetches.delete(user.id);
        if (cacheKey && typeof localStorage !== 'undefined') {
          try { localStorage.removeItem(cacheKey); } catch {}
        }
      }
      refresh();
    };
    window.addEventListener(DEV_SIMULATION_EVENT, handleDevChange);
    window.addEventListener(SUBSCRIPTION_UPDATED_EVENT, handleDevChange);
    return () => {
      window.removeEventListener(DEV_SIMULATION_EVENT, handleDevChange);
      window.removeEventListener(SUBSCRIPTION_UPDATED_EVENT, handleDevChange);
    };
  }, [user, cacheKey, refresh]);

  return { ...state, refresh };
}

