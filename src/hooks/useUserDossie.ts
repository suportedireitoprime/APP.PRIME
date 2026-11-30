import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { rotaParaFuncao, FEATURE_LABELS } from '@/lib/rotaFuncoes';
import { inicioCiclo, diasParaRenovar, contarUsos } from '@/lib/cotaCiclo';
import { loadLimits, type FeatureLimitConfig } from '@/hooks/useFeatureLimit';

export interface UserCotaItem {
  key: string;
  label: string;
  description: string | null;
  category: string;
  period: 'daily' | 'monthly' | 'lifetime';
  limit: number;
  used: number;
  remaining: number;
  percent: number;
  status: 'terminou' | 'em_uso' | 'disponivel' | 'assinantes';
}

export interface FuncaoStat {
  label: string;
  grupo: string;
  hits: number;
  segundos: number;
  ultimaVez: string;
}

export interface DiaAtividade {
  date: string;
  label: string;
  ativo: boolean;
  sessoes: number;
}

export interface HorarioPicoInfo {
  horaPico: number | null;
  faixaLabel: string;
  turnoDominante: string;
  turnos: { label: string; count: number; pct: number }[];
}

export interface Dossie {
  perfil: any;
  funcoes: FuncaoStat[];
  totalSegundos: number;
  segundosHoje: number;
  hitsHoje: number;
  sessoesHoje: number;
  sessoesTotal: number;
  diasAtivos30: number;
  ultimos14Dias: DiaAtividade[];
  horarioPico: HorarioPicoInfo;
  rotaAtual: { label: string; route: string; lastSeenAt: string | null } | null;
  primeiraHoje?: string | null;
  ultimaHoje?: string | null;
  features: { label: string; count: number }[];
  cotas: UserCotaItem[];
  cotasResumo: {
    total: number;
    terminadas: number;
    emUso: number;
    disponiveis: number;
    assinantes: number;
    diasParaRenovar: number;
  };
  eventos: { label: string; count: number }[];
  contadores: { favoritos: number; grifos: number; anotacoes: number };
  assinatura: any;
  horus: any;
  horusStats: any;
  geo: {
    pais: string | null;
    uf: string | null;
    cidade: string | null;
    timezone: string | null;
    locale: string | null;
    deviceModel?: string | null;
  };
  plataformas: [string, number][];
  ultimaSessao?: string | null;
  primeiraSessao?: string | null;
}

const GAP_MAX = 10 * 60 * 1000;

export const hora = (v?: string | null) =>
  v ? new Date(v).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';

export const dia = (v?: string | null) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—');

export function useUserDossie(userId: string | null) {
  const [loading, setLoading] = useState(false);
  const [d, setD] = useState<Dossie | null>(null);

  useEffect(() => {
    if (!userId) {
      setD(null);
      return;
    }
    let cancel = false;
    void (async () => {
      setLoading(true);
      setD(null);
      const desde30 = new Date(Date.now() - 30 * 86400_000).toISOString();
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const desdeHoje = hoje.toISOString();

      try {
        const [
          perfilR,
          logR,
          sessR,
          featR,
          evR,
          favR,
          grifR,
          anotR,
          assR,
          horusR,
          horusStatsR,
          activityR,
          limitsR,
        ] = await Promise.all([
          supabase.from('profiles' as any).select('*').eq('id', userId).maybeSingle(),
          supabase
            .from('app_events' as any)
            .select('event_name, metadata, created_at')
            .eq('user_id', userId)
            .in('event_name', ['page_view', 'screen_exit'])
            .gte('created_at', desde30)
            .order('created_at', { ascending: true })
            .limit(2000),
          supabase
            .from('user_sessions' as any)
            .select('started_at, platform, initial_route, pais, uf, cidade, timezone, locale, user_agent')
            .eq('user_id', userId)
            .gte('started_at', desde30)
            .order('started_at', { ascending: false })
            .limit(500),
          supabase
            .from('feature_usage' as any)
            .select('feature_key, scope_value, ref_key, used_at')
            .eq('user_id', userId)
            .limit(3000),
          supabase
            .from('app_events' as any)
            .select('event_name, created_at')
            .eq('user_id', userId)
            .gte('created_at', desde30)
            .limit(2000),
          supabase.from('artigos_favoritos' as any).select('id', { count: 'exact', head: true }).eq('user_id', userId),
          supabase.from('artigos_grifos' as any).select('id', { count: 'exact', head: true }).eq('user_id', userId),
          supabase.from('artigos_anotacoes' as any).select('id', { count: 'exact', head: true }).eq('user_id', userId),
          supabase
            .from('play_subscriptions' as any)
            .select('product_id, base_plan_id, status, expires_at, auto_renewing')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('horus_whatsapp_users' as any)
            .select('phone_e164, verified_at, msg_count, last_seen_at, first_seen_at, blocked, onboarding_state, nome_preferido, linked_at')
            .or(`user_id.eq.${userId},linked_user_id.eq.${userId}`)
            .order('verified_at', { ascending: false, nullsFirst: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('horus_user_stats' as any)
            .select('telefone, ultima_atividade_em, dias_streak_estudo')
            .eq('user_id', userId)
            .maybeSingle(),
          supabase
            .from('user_activity_log' as any)
            .select('current_route, last_seen_at')
            .eq('user_id', userId)
            .maybeSingle(),
          loadLimits(),
        ]);
        if (cancel) return;

        const allLimits = (limitsR as FeatureLimitConfig[]) || [];
        const usageRows = (featR.data as any[]) || [];
        const createdAt = (perfilR.data as any)?.created_at;
        const inicioMes = inicioCiclo(createdAt);
        const hoje00 = new Date();
        hoje00.setHours(0, 0, 0, 0);

        const cotas: UserCotaItem[] = allLimits
          .filter((l) => l.enabled)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((l) => {
            const rowsDoRecurso = usageRows.filter((r) => r.feature_key === l.feature_key);
            let rowsNoPeriodo = rowsDoRecurso;

            if (l.period === 'monthly') {
              rowsNoPeriodo = rowsDoRecurso.filter((r) => new Date(r.used_at) >= inicioMes);
            } else if (l.period === 'daily') {
              rowsNoPeriodo = rowsDoRecurso.filter((r) => new Date(r.used_at) >= hoje00);
            }

            const used = contarUsos(rowsNoPeriodo);
            const limit = l.limit_value;
            const remaining = Math.max(0, limit - used);
            const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;

            let status: UserCotaItem['status'] = 'disponivel';
            if (limit === 0) status = 'assinantes';
            else if (used >= limit) status = 'terminou';
            else if (used > 0) status = 'em_uso';

            return {
              key: l.feature_key,
              label: l.label,
              description: l.description,
              category: l.category,
              period: l.period,
              limit,
              used,
              remaining,
              percent,
              status,
            };
          });

        const cotasResumo = {
          total: cotas.length,
          terminadas: cotas.filter((c) => c.status === 'terminou').length,
          emUso: cotas.filter((c) => c.status === 'em_uso').length,
          disponiveis: cotas.filter((c) => c.status === 'disponivel').length,
          assinantes: cotas.filter((c) => c.status === 'assinantes').length,
          diasParaRenovar: diasParaRenovar(createdAt),
        };

        const logsAll = (logR.data as any[]) || [];
        const pageViews = logsAll.filter((r) => r.event_name === 'page_view');
        const screenExits = logsAll.filter((r) => r.event_name === 'screen_exit');
        const byFunc = new Map<string, FuncaoStat>();
        const exitSecondsByFunc = new Map<string, number>();
        let totalSegundos = 0;
        let segundosHoje = 0;
        let exitSegundosTotal = 0;
        let exitSegundosHoje = 0;
        let hitsHoje = 0;
        let primeiraHoje: string | null = null;
        let ultimaHoje: string | null = null;

        screenExits.forEach((row) => {
          const route = (row.metadata as any)?.route || '/';
          const durMs = Number((row.metadata as any)?.duration_ms || 0);
          if (durMs <= 0) return;
          const sec = durMs / 1000;
          const { label } = rotaParaFuncao(route);
          exitSecondsByFunc.set(label, (exitSecondsByFunc.get(label) || 0) + sec);
          exitSegundosTotal += sec;
          if (row.created_at >= desdeHoje) exitSegundosHoje += sec;
        });

        pageViews.forEach((row, i) => {
          const route = (row.metadata as any)?.route || '/';
          const { label, grupo } = rotaParaFuncao(route);
          const t = new Date(row.created_at).getTime();
          const next = pageViews[i + 1] ? new Date(pageViews[i + 1].created_at).getTime() : t;
          const delta = Math.min(Math.max(next - t, 0), GAP_MAX) / 1000;
          const cur = byFunc.get(label) || { label, grupo, hits: 0, segundos: 0, ultimaVez: row.created_at };
          cur.hits += 1;
          cur.segundos += delta;
          cur.ultimaVez = row.created_at;
          byFunc.set(label, cur);
          totalSegundos += delta;
          if (row.created_at >= desdeHoje) {
            hitsHoje += 1;
            segundosHoje += delta;
          }
        });

        // Prefere o tempo exato de screen_exit quando maior que a estimativa por delta
        for (const [label, exitSec] of exitSecondsByFunc.entries()) {
          const cur = byFunc.get(label);
          if (cur && exitSec > cur.segundos) {
            cur.segundos = exitSec;
          }
        }
        if (exitSegundosTotal > totalSegundos) totalSegundos = exitSegundosTotal;
        if (exitSegundosHoje > segundosHoje) segundosHoje = exitSegundosHoje;

        const sessoes = (sessR.data as any[]) || [];
        const sessoesDeHoje = sessoes.filter((s) => s.started_at >= desdeHoje);
        if (sessoesDeHoje.length > 0) {
          primeiraHoje = sessoesDeHoje[sessoesDeHoje.length - 1].started_at;
          ultimaHoje = sessoesDeHoje[0].started_at;
        }

        const activityData = (activityR as any)?.data as { current_route?: string; last_seen_at?: string } | null;
        const rotaAtual = activityData?.current_route
          ? {
              label: rotaParaFuncao(activityData.current_route).label,
              route: activityData.current_route,
              lastSeenAt: activityData.last_seen_at || null,
            }
          : null;

        if (activityData?.last_seen_at && activityData.last_seen_at >= desdeHoje) {
          if (!ultimaHoje || activityData.last_seen_at > ultimaHoje) {
            ultimaHoje = activityData.last_seen_at;
          }
        }

        // Fallback para usuários com sessões anteriores à ativação do page_view no app_events
        if (byFunc.size === 0) {
          sessoes.forEach((s) => {
            if (!s.initial_route) return;
            const { label, grupo } = rotaParaFuncao(s.initial_route);
            const cur = byFunc.get(label) || { label, grupo, hits: 0, segundos: 0, ultimaVez: s.started_at };
            cur.hits += 1;
            if (s.started_at > cur.ultimaVez) cur.ultimaVez = s.started_at;
            byFunc.set(label, cur);
          });
          if (rotaAtual) {
            const cur = byFunc.get(rotaAtual.label) || {
              label: rotaAtual.label,
              grupo: rotaParaFuncao(rotaAtual.route).grupo,
              hits: 0,
              segundos: 0,
              ultimaVez: rotaAtual.lastSeenAt || new Date().toISOString(),
            };
            cur.hits = Math.max(1, cur.hits);
            byFunc.set(rotaAtual.label, cur);
          }
        }

        // Dias de acesso (últimos 30 dias) e consistência (últimos 14 dias) no fuso de Brasília
        const toSpDateKey = (iso: string) =>
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Sao_Paulo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date(iso));

        const sessoesPorDia = new Map<string, number>();
        const diasAtivosSet = new Set<string>();
        const allTimestamps: string[] = [];

        sessoes.forEach((s) => {
          if (!s.started_at) return;
          const k = toSpDateKey(s.started_at);
          diasAtivosSet.add(k);
          sessoesPorDia.set(k, (sessoesPorDia.get(k) || 0) + 1);
          allTimestamps.push(s.started_at);
        });
        ((evR.data as any[]) || []).forEach((ev) => {
          if (!ev.created_at) return;
          diasAtivosSet.add(toSpDateKey(ev.created_at));
          allTimestamps.push(ev.created_at);
        });
        if (activityData?.last_seen_at && activityData.last_seen_at >= desde30) {
          diasAtivosSet.add(toSpDateKey(activityData.last_seen_at));
          allTimestamps.push(activityData.last_seen_at);
        }

        const ultimos14Dias: DiaAtividade[] = [];
        for (let i = 13; i >= 0; i--) {
          const dt = new Date(Date.now() - i * 86400_000);
          const k = toSpDateKey(dt.toISOString());
          const label = new Intl.DateTimeFormat('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: '2-digit',
          }).format(dt);
          ultimos14Dias.push({
            date: k,
            label,
            ativo: diasAtivosSet.has(k),
            sessoes: sessoesPorDia.get(k) || 0,
          });
        }

        // Horário de pico (fuso America/Sao_Paulo)
        const hourCounts = new Array<number>(24).fill(0);
        const turnoCounts = { Manhã: 0, Tarde: 0, Noite: 0, Madrugada: 0 };
        allTimestamps.forEach((ts) => {
          const hStr = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Sao_Paulo',
            hour: '2-digit',
            hour12: false,
          }).format(new Date(ts));
          const h = Number(hStr) % 24;
          hourCounts[h] += 1;
          if (h >= 6 && h < 12) turnoCounts.Manhã += 1;
          else if (h >= 12 && h < 18) turnoCounts.Tarde += 1;
          else if (h >= 18) turnoCounts.Noite += 1;
          else turnoCounts.Madrugada += 1;
        });

        let horaPico: number | null = null;
        let maxHourCount = 0;
        hourCounts.forEach((c, h) => {
          if (c > maxHourCount) {
            maxHourCount = c;
            horaPico = h;
          }
        });

        const totalTimestamps = allTimestamps.length;
        const turnos = (['Manhã', 'Tarde', 'Noite', 'Madrugada'] as const).map((label) => ({
          label,
          count: turnoCounts[label],
          pct: totalTimestamps > 0 ? Math.round((turnoCounts[label] / totalTimestamps) * 100) : 0,
        }));
        const turnoDominante =
          totalTimestamps > 0 ? [...turnos].sort((a, b) => b.count - a.count)[0].label : '—';
        const faixaLabel =
          horaPico !== null
            ? `${String(horaPico).padStart(2, '0')}h–${String((horaPico + 1) % 24).padStart(2, '0')}h`
            : '—';

        const countBy = (arr: any[], key: string): [string, number][] => {
          const m = new Map<string, number>();
          arr.forEach((r) => m.set(r[key], (m.get(r[key]) || 0) + 1));
          return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
        };

        setD({
          perfil: perfilR.data,
          funcoes: Array.from(byFunc.values()).sort((a, b) => b.hits - a.hits),
          totalSegundos,
          segundosHoje,
          hitsHoje,
          sessoesHoje: sessoesDeHoje.length,
          sessoesTotal: sessoes.length,
          diasAtivos30: diasAtivosSet.size,
          ultimos14Dias,
          horarioPico: {
            horaPico,
            faixaLabel,
            turnoDominante,
            turnos,
          },
          rotaAtual,
          primeiraHoje,
          ultimaHoje,
          features: countBy(usageRows, 'feature_key').map(([k, count]) => ({
            label: FEATURE_LABELS[k] || k,
            count,
          })),
          cotas,
          cotasResumo,
          eventos: countBy((evR.data as any[]) || [], 'event_name')
            .map(([k, count]) => ({ label: k, count }))
            .slice(0, 12),
          contadores: {
            favoritos: favR.count || 0,
            grifos: grifR.count || 0,
            anotacoes: anotR.count || 0,
          },
          assinatura: assR.data,
          horus: (horusR as any)?.data || null,
          horusStats: (horusStatsR as any)?.data || null,
          geo: {
            pais: sessoes.find((x) => x.pais)?.pais ?? (perfilR.data as any)?.pais ?? null,
            uf: sessoes.find((x) => x.uf)?.uf ?? (perfilR.data as any)?.uf ?? null,
            cidade: sessoes.find((x) => x.cidade)?.cidade ?? (perfilR.data as any)?.cidade ?? null,
            timezone: sessoes.find((x) => x.timezone)?.timezone ?? (perfilR.data as any)?.timezone ?? null,
            locale: sessoes.find((x) => x.locale)?.locale ?? (perfilR.data as any)?.locale ?? null,
            deviceModel: (() => {
              const ua = sessoes.find((x) => x.user_agent)?.user_agent;
              if (!ua) return null;
              if (ua.includes('iPhone')) return 'iPhone';
              if (ua.includes('iPad')) return 'iPad';
              const match = ua.match(/\(Linux; Android [^;]+; ([^;]+)\s+Build/);
              return match
                ? match[1]
                : ua.includes('Macintosh')
                  ? 'Mac'
                  : ua.includes('Windows')
                    ? 'Windows'
                    : null;
            })(),
          },
          plataformas: countBy(sessoes.filter((x) => x.platform), 'platform'),
          ultimaSessao: sessoes[0]?.started_at ?? null,
          primeiraSessao: sessoes[sessoes.length - 1]?.started_at ?? null,
        });
      } catch (err: any) {
        console.error('Erro ao carregar dossiê do usuário:', err);
        if (!cancel) {
          toast.error('Erro ao carregar dados do usuário');
        }
      } finally {
        if (!cancel) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancel = true;
    };
  }, [userId]);

  return { loading, d };
}
