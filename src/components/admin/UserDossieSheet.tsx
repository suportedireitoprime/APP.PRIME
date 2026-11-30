// @ts-nocheck
import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Loader2, Clock, Activity, Flame, Star, Calendar, Crown, Phone, Mail,
  GraduationCap, LayoutGrid, MessageCircle, MapPin, Trash2, X, Ban, ShieldAlert, User, ArrowDown,
  Target, Sunrise, Award
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { formatarDuracao } from '@/lib/rotaFuncoes';
import { PushStatusUsuario } from '@/components/admin/PushStatusUsuario';
import { useUserDossie, hora, dia, type UserCotaItem } from '@/hooks/useUserDossie';

export type { UserCotaItem };

interface Props {
  userId: string | null;
  nome?: string | null;
  email?: string | null;
  provider?: string | null;
  avatarUrl?: string | null;
  onClose: () => void;
}

export function UserDossieSheet({ userId, nome, email, provider, avatarUrl, onClose }: Props) {
  const { loading, d } = useUserDossie(userId);
  const [confirmar, setConfirmar] = useState<null | 'menu' | 'ban' | 'delete' | 'downgrade'>(null);
  const [executando, setExecutando] = useState(false);
  const [fotoFull, setFotoFull] = useState(false);
  const [filtroCota, setFiltroCota] = useState<'todas' | 'terminou' | 'em_uso' | 'disponivel'>('todas');

  const executarAcao = async (acao: 'ban' | 'delete' | 'downgrade') => {
    if (!userId) return;
    setExecutando(true);
    try {
      const { data, error } = await supabase.rpc('admin_gerenciar_usuario' as any, {
        _user_id: userId,
        _acao: acao,
      });
      if (error || (data as any)?.error) throw new Error((data as any)?.error || error?.message);
      toast.success(
        acao === 'ban'
          ? 'Usuário banido — não poderá usar este e-mail'
          : acao === 'downgrade'
            ? 'Conta rebaixada para o plano gratuito com sucesso!'
            : 'Conta excluída definitivamente'
      );
      setConfirmar(null);
      onClose();
    } catch (e: any) {
      toast.error('Não foi possível concluir', { description: e?.message });
    } finally {
      setExecutando(false);
    }
  };

  const primeiraFuncao = d?.funcoes[0];
  const segundaFuncao = d?.funcoes[1];
  const maisEngajada = d ? [...d.funcoes].sort((a, b) => b.segundos - a.segundos)[0] : undefined;
  const isPremium = Boolean(
    d?.perfil?.is_premium ||
      d?.assinatura?.status === 'SUBSCRIPTION_STATE_ACTIVE' ||
      d?.assinatura?.status === 'ACTIVE',
  );
  const perfilTipos: string[] = d?.perfil?.perfil_tipos || [];
  const maxHits = Math.max(1, ...(d?.funcoes || []).map((f) => f.hits));
  const telefone =
    d?.horus?.phone_e164 ||
    d?.perfil?.whatsapp_number ||
    d?.perfil?.telefone ||
    d?.horusStats?.telefone ||
    null;

  const horusVerificado = d?.horus?.verified_at || d?.horus?.linked_at || null;
  const horusVerificadoTipo = d?.horus?.verified_at ? 'Verificado' : d?.horus?.linked_at ? 'Verificado (vínculo)' : null;

  const Stat = ({ icon: Icon, label, value, hint }: { icon: any; label: string; value: any; hint?: string }) => (
    <div className="rounded-2xl border border-border/60 bg-secondary/30 px-3.5 py-3 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <Icon className="w-4 h-4 text-primary shrink-0" />
        {hint && <span className="text-[10px] font-medium text-muted-foreground/80 truncate">{hint}</span>}
      </div>
      <div className="font-display text-lg sm:text-xl font-bold text-foreground leading-none tabular-nums truncate">
        {value}
      </div>
      <div className="font-body text-[11.5px] text-muted-foreground mt-1.5 leading-snug">{label}</div>
    </div>
  );

  const Campo = ({ label, value }: { label: string; value: any }) => (
    <div>
      <div className="font-body text-[13px] text-muted-foreground">{label}</div>
      <div className="font-body text-[17px] font-semibold text-foreground leading-tight">{value}</div>
    </div>
  );

  return (
    <Sheet open={!!userId} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl h-[90vh] max-h-[90vh] overflow-y-auto p-0 bg-background border-border"
      >
        <SheetHeader className="px-4 pt-6 pb-4 border-b border-border/50 text-left sticky top-0 bg-background z-10">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {avatarUrl ? (
                <img 
                  src={avatarUrl} 
                  alt="Avatar" 
                  className="w-12 h-12 rounded-full border border-border object-cover shrink-0 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all active:opacity-70" 
                  onClick={() => setFotoFull(true)}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-12 h-12 rounded-full border border-border bg-secondary/50 flex items-center justify-center shrink-0 text-muted-foreground">
                  <User className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <SheetTitle className="font-display text-lg sm:text-xl font-bold text-foreground truncate">
                    {nome || email || 'Usuário'}
                  </SheetTitle>
                  {d && (
                    <span
                      className={cn(
                        'shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border',
                        isPremium
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-secondary border-border/60 text-muted-foreground',
                      )}
                    >
                      {isPremium ? 'Premium' : 'Gratuito'}
                    </span>
                  )}
                </div>
                <p className="font-body text-[13px] text-muted-foreground mt-0.5 truncate">
                  {email || '—'} {provider ? `· ${provider}` : ''}
                </p>
                {d?.rotaAtual && (
                  <p className="font-body text-[11.5px] text-emerald-400 font-medium mt-1 truncate">
                    Em {d.rotaAtual.label} {d.rotaAtual.lastSeenAt ? `· ${hora(d.rotaAtual.lastSeenAt)}` : ''}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmar('menu')}
                aria-label="Excluir ou banir usuário"
                className="w-10 h-10 rounded-full border border-destructive/40 bg-destructive/10 text-destructive flex items-center justify-center hover:bg-destructive/20 active:bg-destructive/30 transition-colors"
              >
                <Trash2 className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="w-10 h-10 rounded-full border border-border/60 bg-secondary/40 text-foreground flex items-center justify-center hover:bg-secondary active:bg-secondary/80 transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
        </SheetHeader>


        {loading || !d ? (
          <div className="flex justify-center py-16 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : (
          <div className="p-4 space-y-4 pb-[calc(4.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]">
            {/* 4 KPIs principais */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <Stat
                icon={Clock}
                label="Tempo de tela hoje"
                value={formatarDuracao(d.segundosHoje)}
                hint={`${d.sessoesHoje || d.hitsHoje} ent.`}
              />
              <Stat
                icon={Calendar}
                label="Tempo em 30 dias"
                value={formatarDuracao(d.totalSegundos)}
                hint={`${d.sessoesTotal} sessões`}
              />
              <Stat
                icon={Activity}
                label="Dias ativos (30d)"
                value={`${d.diasAtivos30}d`}
                hint="de 30 dias"
              />
              <Stat
                icon={Sunrise}
                label="Horário de pico"
                value={d.horarioPico.faixaLabel}
                hint={d.horarioPico.turnoDominante}
              />
            </div>

            {/* Destaques: 1ª e 2ª Funções + Maior engajamento + Hoje */}
            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-body text-[14px] font-semibold text-foreground">
                  <Award className="w-[18px] h-[18px] text-primary" /> Funções mais acessadas
                </div>
                <span className="font-body text-[11px] text-muted-foreground">Últimos 30 dias</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      1ª Mais acessada
                    </span>
                    {primeiraFuncao && (
                      <span className="text-[11px] font-semibold text-foreground tabular-nums">
                        {primeiraFuncao.hits}x · {formatarDuracao(primeiraFuncao.segundos)}
                      </span>
                    )}
                  </div>
                  <div className="font-body text-[15px] font-semibold text-foreground mt-1 truncate">
                    {primeiraFuncao?.label || '—'}
                  </div>
                  {primeiraFuncao?.grupo && (
                    <div className="font-body text-[11.5px] text-muted-foreground truncate">
                      {primeiraFuncao.grupo}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                      2ª Mais acessada
                    </span>
                    {segundaFuncao && (
                      <span className="text-[11px] font-semibold text-foreground tabular-nums">
                        {segundaFuncao.hits}x · {formatarDuracao(segundaFuncao.segundos)}
                      </span>
                    )}
                  </div>
                  <div className="font-body text-[15px] font-semibold text-foreground mt-1 truncate">
                    {segundaFuncao?.label || '—'}
                  </div>
                  {segundaFuncao?.grupo && (
                    <div className="font-body text-[11.5px] text-muted-foreground truncate">
                      {segundaFuncao.grupo}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1 border-t border-border/40">
                <div>
                  <div className="font-body text-[11.5px] text-muted-foreground">Maior engajamento</div>
                  <div className="font-body text-[13.5px] font-semibold text-foreground truncate">
                    {maisEngajada?.label || '—'}
                  </div>
                  {maisEngajada && (
                    <div className="font-body text-[11px] text-emerald-400 tabular-nums">
                      {formatarDuracao(maisEngajada.segundos)}
                    </div>
                  )}
                </div>
                <div>
                  <div className="font-body text-[11.5px] text-muted-foreground">1º acesso hoje</div>
                  <div className="font-body text-[14px] font-semibold text-foreground tabular-nums">
                    {hora(d.primeiraHoje)}
                  </div>
                </div>
                <div>
                  <div className="font-body text-[11.5px] text-muted-foreground">Último hoje</div>
                  <div className="font-body text-[14px] font-semibold text-foreground tabular-nums">
                    {hora(d.ultimaHoje)}
                  </div>
                </div>
              </div>
            </div>

            {/* Telemetria Temporal: Dias de acesso + Horários */}
            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-body text-[14px] font-semibold text-foreground">
                  <Flame className="w-[18px] h-[18px] text-primary" /> Frequência & Horários
                </div>
                <span className="font-body text-[11px] text-muted-foreground tabular-nums">
                  Últimos 14 dias
                </span>
              </div>

              {/* Grade 14 dias */}
              <div className="grid grid-cols-14 gap-1" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
                {d.ultimos14Dias.map((day) => (
                  <div key={day.date} className="flex flex-col items-center gap-1" title={`${day.label}: ${day.sessoes} sessões`}>
                    <div
                      className={cn(
                        'w-full h-6 rounded-md border transition-colors',
                        day.ativo
                          ? 'bg-emerald-500/80 border-emerald-400/60 shadow-[0_0_6px_rgba(16,185,129,0.25)]'
                          : 'bg-background/50 border-border/40',
                      )}
                    />
                    <span className="text-[9px] text-muted-foreground/70 tabular-nums">
                      {day.label.slice(0, 2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Distribuição por turno */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-border/40">
                {d.horarioPico.turnos.map((t) => (
                  <div key={t.label} className="rounded-xl bg-background/40 border border-border/40 px-2.5 py-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-foreground">{t.label}</span>
                      <span className="text-muted-foreground tabular-nums">{t.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full bg-primary/80 rounded-full" style={{ width: `${t.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3">
              <div className="flex items-center gap-2 font-body text-[14px] font-medium text-muted-foreground">
                <GraduationCap className="w-[18px] h-[18px] text-primary" /> Perfil
              </div>
              <div className="flex flex-wrap gap-2">
                {perfilTipos.length ? (
                  perfilTipos.map((t) => (
                    <span key={t} className="rounded-full border border-border/60 bg-background/60 px-3 py-1 font-body text-[13px] text-foreground">
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="font-body text-[14px] text-muted-foreground">Não informado</span>
                )}
                {d.perfil?.faixa_etaria && (
                  <span className="rounded-full border border-border/60 bg-background/60 px-3 py-1 font-body text-[13px] text-foreground">
                    {d.perfil.faixa_etaria}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="flex items-center gap-2 font-body text-[15px] text-foreground">
                  <Crown className="w-4 h-4 text-muted-foreground shrink-0" /> {(d.perfil?.is_premium || d.assinatura?.status === 'SUBSCRIPTION_STATE_ACTIVE' || d.assinatura?.status === 'ACTIVE') ? 'Premium' : 'Gratuito'}
                </div>
                <div className="flex items-center gap-2 font-body text-[15px] text-foreground">
                  <Calendar className="w-4 h-4 text-muted-foreground shrink-0" /> Desde {dia(d.perfil?.created_at)}
                </div>
                <div className="flex items-center gap-2 font-body text-[15px] text-foreground truncate">
                  <Phone className="w-4 h-4 text-muted-foreground shrink-0" /> {telefone || 'Sem número (pulou no cadastro)'}
                </div>
                <div className="flex items-center gap-2 font-body text-[15px] text-foreground truncate">
                  <Mail className="w-4 h-4 text-muted-foreground shrink-0" /> <span className="truncate">{email || '—'}</span>
                </div>
              </div>
              {d.assinatura && (
                <div className="font-body text-[14px] text-muted-foreground pt-1">
                  Assinatura: {d.assinatura.base_plan_id || d.assinatura.product_id} ·{' '}
                  {String(d.assinatura.status || '').replace('SUBSCRIPTION_STATE_', '')}
                  {d.assinatura.expires_at ? ` · expira ${dia(d.assinatura.expires_at)}` : ''}
                </div>
              )}
            </div>

            {/* SEÇÃO: COTAS DE USO DO USUÁRIO */}
            {d.cotas && d.cotas.length > 0 && (
              <div className="rounded-2xl border border-purple-500/30 bg-purple-950/15 p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-body text-[14px] font-semibold text-foreground">
                    <Target className="w-5 h-5 text-purple-400" />
                    <span>Consumo de Recursos</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-medium">
                      {d.perfil?.is_premium ? 'Assinante (Ilimitado)' : 'Plano Gratuito'}
                    </span>
                  </div>
                  {d.cotasResumo?.diasParaRenovar != null && (
                    <span className="text-[11px] text-muted-foreground bg-background/60 border border-border/50 px-2.5 py-0.5 rounded-full">
                      Renova em {d.cotasResumo.diasParaRenovar}d
                    </span>
                  )}
                </div>

                {/* 4 Cards de Resumo */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setFiltroCota(filtroCota === 'terminou' ? 'todas' : 'terminou')}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all',
                      d.cotasResumo.terminadas > 0
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                        : 'bg-secondary/40 border-border/40 text-muted-foreground',
                      filtroCota === 'terminou' && 'ring-2 ring-rose-400'
                    )}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Terminadas</div>
                    <div className="text-lg font-bold font-display leading-tight">{d.cotasResumo.terminadas}</div>
                    <div className="text-[9.5px] opacity-70">100% atingidas</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroCota(filtroCota === 'em_uso' ? 'todas' : 'em_uso')}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all',
                      d.cotasResumo.emUso > 0
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-secondary/40 border-border/40 text-muted-foreground',
                      filtroCota === 'em_uso' && 'ring-2 ring-amber-400'
                    )}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Em Uso</div>
                    <div className="text-lg font-bold font-display leading-tight">{d.cotasResumo.emUso}</div>
                    <div className="text-[9.5px] opacity-70">Parcialmente usadas</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroCota(filtroCota === 'disponivel' ? 'todas' : 'disponivel')}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all',
                      'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
                      filtroCota === 'disponivel' && 'ring-2 ring-emerald-400'
                    )}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Disponíveis</div>
                    <div className="text-lg font-bold font-display leading-tight">{d.cotasResumo.disponiveis}</div>
                    <div className="text-[9.5px] opacity-70">Ainda intactas</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroCota('todas')}
                    className={cn(
                      'hidden sm:block p-2.5 rounded-xl border text-left transition-all bg-secondary/40 border-border/40 text-muted-foreground',
                      filtroCota === 'todas' && 'ring-2 ring-primary'
                    )}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Total</div>
                    <div className="text-lg font-bold font-display text-foreground leading-tight">{d.cotasResumo.total}</div>
                    <div className="text-[9.5px] opacity-70">Funções rastreadas</div>
                  </button>
                </div>

                {/* Filtros em Pílulas */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setFiltroCota('todas')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border text-xs font-medium transition-all shrink-0',
                      filtroCota === 'todas' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background/60 border-border/60 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Todas ({d.cotas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroCota('terminou')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border text-xs font-medium transition-all shrink-0 flex items-center gap-1',
                      filtroCota === 'terminou' ? 'bg-rose-500 text-white border-rose-600' : 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                    )}
                  >
                    🛑 Terminadas ({d.cotasResumo.terminadas})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroCota('em_uso')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border text-xs font-medium transition-all shrink-0 flex items-center gap-1',
                      filtroCota === 'em_uso' ? 'bg-amber-500 text-black font-semibold border-amber-600' : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                    )}
                  >
                    ⚠️ Em Uso ({d.cotasResumo.emUso})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroCota('disponivel')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border text-xs font-medium transition-all shrink-0 flex items-center gap-1',
                      filtroCota === 'disponivel' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                    )}
                  >
                    🟢 Disponíveis ({d.cotasResumo.disponiveis})
                  </button>
                </div>

                {/* Lista de Cotas Filtrada */}
                <div className="space-y-2">
                  {d.cotas
                    .filter((c) => {
                      if (filtroCota === 'terminou') return c.status === 'terminou';
                      if (filtroCota === 'em_uso') return c.status === 'em_uso';
                      if (filtroCota === 'disponivel') return c.status === 'disponivel';
                      return true;
                    })
                    .map((c) => {
                      const isTerminou = c.status === 'terminou';
                      const isEmUso = c.status === 'em_uso';
                      const isAssinantes = c.status === 'assinantes';

                      return (
                        <div
                          key={c.key}
                          className={cn(
                            'rounded-xl border p-3 transition-all',
                            isTerminou
                              ? 'bg-rose-500/10 border-rose-500/40 shadow-sm shadow-rose-950/30'
                              : isEmUso
                              ? 'bg-amber-500/5 border-amber-500/30'
                              : isAssinantes
                              ? 'bg-purple-500/5 border-purple-500/20 opacity-80'
                              : 'bg-background/50 border-border/50'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-body text-sm font-semibold text-foreground">
                                  {c.label}
                                </span>
                                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/40">
                                  {c.period === 'monthly' ? 'Mensal' : c.period === 'daily' ? 'Diário' : 'Vitalício'}
                                </span>
                              </div>
                              {c.description && (
                                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                                  {c.description}
                                </p>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              {isAssinantes ? (
                                <span className="text-xs font-bold text-purple-400 bg-purple-500/10 border border-purple-500/30 px-2 py-0.5 rounded-full">
                                  Só Assinantes
                                </span>
                              ) : isTerminou ? (
                                <span className="text-xs font-bold text-rose-400 bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                  🛑 Terminou ({c.used}/{c.limit})
                                </span>
                              ) : isEmUso ? (
                                <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                                  {c.used}/{c.limit} usados ({c.remaining} restantes)
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                                  0/{c.limit} (Intacta)
                                </span>
                              )}
                            </div>
                          </div>

                          {!isAssinantes && c.limit > 0 && (
                            <div className="mt-2.5 space-y-1">
                              <div className="h-1.5 w-full rounded-full bg-background/80 overflow-hidden border border-border/30">
                                <div
                                  className={cn(
                                    'h-full transition-all duration-300 rounded-full',
                                    isTerminou
                                      ? 'bg-rose-500'
                                      : isEmUso
                                      ? 'bg-amber-400'
                                      : 'bg-emerald-500/40'
                                  )}
                                  style={{ width: `${c.percent}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                                <span>{c.percent}% consumido</span>
                                <span>{isTerminou ? 'Limite atingido' : `${c.remaining} disponível(is)`}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3">
              <div className="flex items-center gap-2 font-body text-[14px] font-medium text-muted-foreground">
                <MapPin className="w-[18px] h-[18px] text-primary" /> Localização e dispositivo
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="País" value={d.geo.pais || 'Não capturado'} />
                <Campo label="Estado / região" value={d.geo.uf || '—'} />
                <Campo label="Cidade" value={d.geo.cidade || '—'} />
                <Campo label="Fuso horário" value={d.geo.timezone || '—'} />
                <Campo label="Idioma do aparelho" value={d.geo.locale || '—'} />
                <Campo
                  label="Plataformas"
                  value={
                    d.plataformas.length
                      ? d.plataformas.map(([p, n]) => `${p} (${n})`).join(', ')
                      : '—'
                  }
                />
                <Campo label="Primeira sessão" value={dia(d.primeiraSessao)} />
                <Campo label="Última sessão" value={`${dia(d.ultimaSessao)} ${hora(d.ultimaSessao)}`} />
                <Campo label="Sessões (30 dias)" value={d.sessoesTotal} />
                <Campo label="Dispositivo" value={d.geo.deviceModel || 'Não identificado'} />
              </div>
              {!d.geo.pais && (
                <p className="font-body text-[13px] text-muted-foreground">
                  Sem localização registrada: o usuário ainda não abriu o app depois da coleta de país/estado.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3">
              <div className="flex items-center gap-2 font-body text-[14px] font-medium text-muted-foreground">
                <MessageCircle className="w-[18px] h-[18px] text-primary" /> Horus (WhatsApp)
              </div>
              {d.horus ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-border/60 bg-background/60 px-3 py-1 font-body text-[14px] text-foreground">
                      {d.horus.phone_e164 || telefone || '—'}
                    </span>
                    <span className={`rounded-full px-3 py-1 font-body text-[13px] font-medium ${horusVerificado ? 'bg-primary/15 text-primary' : 'bg-destructive/15 text-destructive'}`}>
                      {horusVerificado ? `${horusVerificadoTipo} · ${dia(horusVerificado)}` : 'Não verificado'}
                    </span>
                    {d.horus.blocked && (
                      <span className="rounded-full bg-destructive/15 px-3 py-1 font-body text-[13px] text-destructive">Bloqueado</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Campo label="Mensagens trocadas" value={d.horus.msg_count ?? 0} />
                    <Campo
                      label="Última interação"
                      value={d.horus.last_seen_at ? `${dia(d.horus.last_seen_at)} ${hora(d.horus.last_seen_at)}` : '—'}
                    />
                    <Campo label="Primeiro contato" value={dia(d.horus.first_seen_at)} />
                    <Campo label="Vinculado em" value={dia(d.horus.linked_at)} />
                  </div>
                  <div className="font-body text-[14px] text-muted-foreground">
                    {(d.horus.msg_count ?? 0) > 0 ? 'Interage com o Horus' : 'Ainda não conversou com o Horus'}
                  </div>
                </>
              ) : (
                <p className="font-body text-[15px] text-muted-foreground">
                  {telefone ? `Número ${telefone} sem vínculo verificado no Horus.` : 'Não vinculou número ao Horus.'}
                </p>
              )}
            </div>

            {userId && <PushStatusUsuario userId={userId} />}

            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3.5">
              <div className="flex items-center gap-2 font-body text-[14px] font-medium text-muted-foreground">
                <LayoutGrid className="w-[18px] h-[18px] text-primary" /> Funções percorridas (30 dias)
              </div>
              {d.funcoes.length === 0 ? (
                <p className="font-body text-[15px] text-muted-foreground">Sem registros.</p>
              ) : (
                d.funcoes.map((f) => (
                  <div key={f.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-body text-[16px] font-semibold text-foreground truncate">{f.label}</div>
                        <div className="font-body text-[13px] text-muted-foreground">{f.grupo}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-body text-[15px] text-foreground">{f.hits}x</div>
                        <div className="font-body text-[13px] text-muted-foreground">{formatarDuracao(f.segundos)}</div>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-background/70 overflow-hidden">
                      <div className="h-full bg-primary/70" style={{ width: `${(f.hits / maxHits) * 100}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>

            {d.features.length > 0 && (
              <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-body text-[14px] font-medium text-muted-foreground">
                  <Activity className="w-[18px] h-[18px] text-primary" /> Recursos usados
                </div>
                {d.features.map((f) => (
                  <div key={f.label} className="flex items-center justify-between gap-3 min-h-[28px]">
                    <span className="font-body text-[15px] text-foreground truncate">{f.label}</span>
                    <span className="font-body text-[15px] font-semibold text-muted-foreground">{f.count}x</span>
                  </div>
                ))}
              </div>
            )}

            {d.eventos.length > 0 && (
              <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-2.5">
                <div className="font-body text-[14px] font-medium text-muted-foreground">Eventos registrados</div>
                {d.eventos.map((e) => (
                  <div key={e.label} className="flex items-center justify-between gap-3 min-h-[28px]">
                    <span className="font-body text-[15px] text-foreground truncate">{e.label}</span>
                    <span className="font-body text-[15px] font-semibold text-muted-foreground">{e.count}x</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              <Stat icon={Star} label="Favoritos" value={d.contadores.favoritos} />
              <Stat icon={Star} label="Grifos" value={d.contadores.grifos} />
              <Stat icon={Star} label="Anotações" value={d.contadores.anotacoes} />
            </div>
          </div>
        )}
      </SheetContent>

      <Sheet open={!!confirmar} onOpenChange={(v) => !v && !executando && setConfirmar(null)}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 bg-background border-border">
          <div className="p-5 space-y-4">
            {confirmar === 'menu' ? (
              <>
                <div>
                  <div className="font-display text-lg font-bold text-foreground">Ações do usuário</div>
                  <p className="font-body text-[13px] text-muted-foreground mt-1 truncate">{email || nome}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmar('ban')}
                  className="w-full flex items-start gap-3 rounded-2xl border border-border/60 bg-secondary/30 px-4 py-4 text-left hover:bg-secondary/60 transition-colors"
                >
                  <Ban className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <div className="font-body text-[15px] font-semibold text-foreground">Banir usuário</div>
                    <div className="font-body text-[12.5px] text-muted-foreground mt-0.5">
                      Bloqueia o acesso e mantém o e-mail reservado — não poderá criar outra conta com ele.
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmar('downgrade')}
                  className="w-full flex items-start gap-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 px-4 py-4 text-left hover:bg-orange-500/20 transition-colors"
                >
                  <ArrowDown className="w-5 h-5 text-orange-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-body text-[15px] font-semibold text-orange-500">Rebaixar conta</div>
                    <div className="font-body text-[12.5px] text-muted-foreground mt-0.5">
                      Remove o plano premium e rebaixa a conta para a versão gratuita.
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmar('delete')}
                  className="w-full flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-4 text-left hover:bg-destructive/20 transition-colors"
                >
                  <Trash2 className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                  <div>
                    <div className="font-body text-[15px] font-semibold text-destructive">Excluir conta</div>
                    <div className="font-body text-[12.5px] text-muted-foreground mt-0.5">
                      Apaga a conta e todos os dados. O e-mail fica livre para um novo cadastro.
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmar(null)}
                  className="w-full rounded-2xl border border-border/60 px-4 py-3 font-body text-[14px] text-muted-foreground"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-6 h-6 text-destructive shrink-0" />
                  <div>
                    <div className="font-display text-lg font-bold text-foreground">
                      {confirmar === 'ban' ? 'Banir este usuário?' : confirmar === 'delete' ? 'Excluir a conta?' : 'Rebaixar para Gratuito?'}
                    </div>
                    <p className="font-body text-[13px] text-muted-foreground mt-1">
                      {confirmar === 'ban'
                        ? 'Ele perde o acesso imediatamente e o e-mail continua bloqueado para novos cadastros.'
                        : confirmar === 'delete'
                        ? 'Todos os dados serão apagados definitivamente. Esta ação não pode ser desfeita.'
                        : 'O usuário perderá o acesso aos recursos premium e voltará ao plano básico.'}
                    </p>
                    <p className="font-body text-[12.5px] text-foreground mt-2 truncate">{email || nome}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={executando}
                    onClick={() => setConfirmar('menu')}
                    className="rounded-2xl border border-border/60 px-4 py-3 font-body text-[14px] text-muted-foreground disabled:opacity-50"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={executando}
                    onClick={() => executarAcao(confirmar as 'ban' | 'delete' | 'downgrade')}
                    className="rounded-2xl bg-destructive px-4 py-3 font-body text-[14px] font-semibold text-destructive-foreground inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {executando && <Loader2 className="w-4 h-4 animate-spin" />}
                    {confirmar === 'ban' ? 'Banir' : confirmar === 'delete' ? 'Excluir' : 'Rebaixar'}
                  </button>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {fotoFull && avatarUrl
        ? createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center cursor-pointer transition-opacity duration-200"
              onClick={() => setFotoFull(false)}
            >
              <button
                type="button"
                onClick={() => setFotoFull(false)}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-colors z-10"
                aria-label="Fechar foto"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={avatarUrl}
                alt={nome || 'Avatar'}
                referrerPolicy="no-referrer"
                className="max-w-[90vw] max-h-[85vh] rounded-2xl object-contain shadow-2xl transition-transform duration-300"
                onClick={(e) => e.stopPropagation()}
              />
            </div>,
            document.body,
          )
        : null}
    </Sheet>
  );
}
