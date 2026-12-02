import { AlertTriangle, Check, ChevronRight, Crown, Target, Timer, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatarDuracao } from '@/lib/rotaFuncoes';
import type { CardId, Row } from './visaoGeralTypes';
import {
  PlatformBadge,
  ProviderTag,
  formatPlanoTag,
  formatStatusPt,
  formatTempoCadastro,
  hora,
  renderTrialCountdown,
} from './visaoGeralUtils';

interface VisaoGeralListaRowProps {
  row: Row;
  open: CardId | null;
  isNew: boolean;
  onSelect: (row: Row) => void;
}

export function VisaoGeralListaRow({ row: r, open, isNew, onSelect }: VisaoGeralListaRowProps) {
  const isOnlineView = open === 'online' || open === 'online5m';
  const hasLocation =
    isOnlineView && r.subtitle && r.subtitle !== 'Desconhecida' && r.subtitle !== 'App aberto';

  return (
    <button
      type="button"
      onClick={() => r.userId && onSelect(r)}
      className={cn(
        'group w-full text-left flex items-start gap-3 p-3.5 rounded-2xl border transition-all',
        'bg-card/60 hover:bg-secondary/60 active:scale-[0.99] border-border/60 hover:border-border',
        r.userId ? 'cursor-pointer' : 'cursor-default',
        isNew && 'bg-emerald-500/[0.07] border-emerald-500/30',
      )}
    >
      {/* Avatar */}
      <div className="relative shrink-0 mt-0.5">
        <div className="w-10 h-10 rounded-full overflow-hidden border border-border/80 bg-primary/10 flex items-center justify-center">
          <span className="font-display font-bold text-primary text-sm uppercase">
            {r.title.charAt(0)}
          </span>
          {r.avatarUrl && r.avatarUrl !== 'null' && (
            <img
              src={r.avatarUrl}
              alt={r.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover rounded-full"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
        </div>
        {isNew && (
          <span
            title="Novo registro"
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-background"
          />
        )}
      </div>

      {/* Conteúdo principal */}
      <div className="flex-1 min-w-0">
        {/* Linha 1: Nome + badges + horário */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="font-body text-sm font-semibold text-foreground truncate max-w-[190px] sm:max-w-none">
              {r.title}
            </span>
            {r.isPremium && (
              <Crown className="w-3.5 h-3.5 text-[#FFD700] fill-[#FFD700] shrink-0" />
            )}
            {r.isAdmin && (
              <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                ADMIN
              </span>
            )}
            {typeof r.acessos === 'number' && r.acessos > 1 && (
              <span
                title={`${r.acessos} acessos no dia`}
                className="shrink-0 rounded-md bg-rose-500/15 border border-rose-500/25 px-1.5 py-[1px] font-body text-[10px] font-bold text-rose-400 tabular-nums"
              >
                {r.acessos}x
              </span>
            )}
            {typeof r.tempo_tela === 'number' && r.tempo_tela > 0 && (
              <span
                title="Tempo de tela"
                className="shrink-0 font-body text-[10.5px] font-semibold text-emerald-400 tabular-nums"
              >
                · {formatarDuracao(r.tempo_tela)}
              </span>
            )}
          </div>

          <div className="shrink-0 flex items-center gap-1 text-muted-foreground/80">
            {r.meta && (
              <span className="font-body text-[11px] font-medium tabular-nums">{r.meta}</span>
            )}
            {r.userId && (
              <ChevronRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-90 group-hover:translate-x-0.5 transition-all" />
            )}
          </div>
        </div>

        {/* Linha 2: E-mail / subtítulo */}
        <div className="mt-0.5">
          {r.email ? (
            <p className="font-body text-xs text-muted-foreground/85 truncate">{r.email}</p>
          ) : (
            <p className="font-body text-xs text-muted-foreground/45 italic truncate">
              {r.subtitle || 'Usuário'}
            </p>
          )}
        </div>

        {/* Linha 3: Status, plano, faixa etária e tela atual */}
        <div className="flex items-center gap-1.5 flex-wrap mt-2">
          {r.planTag ? (
            <>
              <span
                className="shrink-0 inline-flex items-center rounded-md bg-secondary border border-border/50 px-1.5 py-0.5 text-[9.5px] font-bold text-foreground"
                title={r.planTag.plano}
              >
                {formatPlanoTag(r.planTag.plano)}
              </span>
              <span className="shrink-0 inline-flex items-center rounded-md bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-400 tabular-nums">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  r.planValue || 0,
                )}
              </span>
              {r.planTag.installmentInfo && (
                <span
                  className={cn(
                    'shrink-0 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums',
                    r.planTag.installmentInfo.toLowerCase().includes('à vista')
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      : 'bg-sky-500/10 border-sky-500/25 text-sky-300',
                  )}
                >
                  {r.planTag.installmentInfo}
                </span>
              )}
              <span
                className={cn(
                  'shrink-0 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold',
                  r.planTag.status?.toLowerCase() === 'ativo' ||
                    r.planTag.status?.toLowerCase() === 'active'
                    ? 'bg-secondary/60 border-border/50 text-emerald-400'
                    : r.planTag.status?.toLowerCase() === 'cancelado' ||
                        r.planTag.status?.toLowerCase().includes('expir')
                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                      : 'bg-secondary/50 border-border/50 text-muted-foreground',
                )}
              >
                {formatStatusPt(r.planTag.status)}
              </span>
              {r.planTag.autoRenewDisabled && (
                <span
                  title="Renovação automática desativada — não será cobrado novamente"
                  className="shrink-0 inline-flex items-center rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-300"
                >
                  NÃO RENOVA
                </span>
              )}
              {r.planTag.expires_at && (
                <span
                  className="shrink-0 inline-flex items-center text-[10px] font-medium text-muted-foreground/80 truncate"
                  title={`Expira em: ${r.planTag.expires_at}`}
                >
                  Até{' '}
                  {(() => {
                    const d = new Date(r.planTag.expires_at);
                    return isNaN(d.getTime())
                      ? r.planTag.expires_at
                      : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
                  })()}
                </span>
              )}
            </>
          ) : isOnlineView ? (
            renderTrialCountdown(r.created_at, r.isPremium ?? r.is_premium)
          ) : (
            <span className="text-[10.5px] text-muted-foreground/80">
              {formatTempoCadastro(r.created_at, null)}
            </span>
          )}

          {hasLocation && (
            <span className="inline-flex items-center rounded-md bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-[1px] font-body text-[10px] font-medium text-emerald-400 truncate max-w-[160px]">
              Em {r.subtitle}
            </span>
          )}

          {r.faixaEtaria && (
            <span className="text-[10px] text-muted-foreground/70 truncate">
              · {r.faixaEtaria}
            </span>
          )}
        </div>

        {/* Linha 4: Rodapé compacto com provedor + origem (Apple/Android/Web) + dossiê de uso */}
        {(r.provider || r.platform || isOnlineView || r.googleId) && (
          <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-border/40">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <ProviderTag provider={r.provider} />
              <PlatformBadge platform={r.platform} deviceDetail={r.deviceDetail} />
              {r.googleId && (
                <span
                  className="text-[9.5px] text-muted-foreground/60 uppercase truncate max-w-[110px]"
                  title="Google Subscription ID / Token"
                >
                  {r.googleId.slice(0, 14)}…
                </span>
              )}
            </div>

            {isOnlineView && (
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-purple-300/90 group-hover:text-purple-200 transition-colors"
                title="Clique para ver o dossiê e o status detalhado de uso"
              >
                <Target className="w-3 h-3 text-purple-400" />
                Uso de Recursos
              </span>
            )}
          </div>
        )}

        {/* Status de Checkout (viu_planos) */}
        {open === 'viu_planos' && <CheckoutStatusBlock row={r} />}

        {/* Logs de Checkout */}
        {r.logsCheckout && r.logsCheckout.length > 0 && <CheckoutLogsBlock logs={r.logsCheckout} />}
      </div>
    </button>
  );
}

function CheckoutStatusBlock({ row: r }: { row: Row }) {
  return (
    <div className="flex flex-col gap-1 mt-2">
      {r.checkoutStatus === 'pago' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.25)]">
            <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />
            PAGAMENTO CONFIRMADO
          </span>
          {r.checkoutDetalhes && (
            <span className="text-[10px] font-bold text-emerald-400">· {r.checkoutDetalhes}</span>
          )}
        </div>
      )}

      {r.checkoutStatus === 'recusado' && (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[10px] font-black text-rose-300 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.3)]">
              <AlertTriangle className="w-3 h-3 text-rose-400" />
              PAGAMENTO RECUSADO PELO BANCO
            </span>
          </div>
          {r.checkoutDetalhes && (
            <p className="text-[10px] font-medium text-rose-400/90 leading-tight">
              Motivo: {r.checkoutDetalhes}
            </p>
          )}
        </div>
      )}

      {r.checkoutStatus === 'enviando' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-300">
            <Timer className="w-3 h-3 text-amber-400" />
            PIX GERADO / AGUARDANDO PAGAMENTO
          </span>
        </div>
      )}

      {r.checkoutStatus === 'etapa2_parou' && (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-400">
              <Timer className="w-3 h-3 text-amber-400" />
              PAROU NA ETAPA 2 (DADOS PREENCHIDOS)
            </span>
            {r.checkoutDetalhes && (
              <span className="text-[9.5px] font-semibold text-amber-300">
                · {r.checkoutDetalhes}
              </span>
            )}
          </div>
          <p className="text-[9.5px] text-zinc-400 leading-tight">
            Preencheu os dados de cadastro, mas não enviou pagamento (cartão ou PIX).
          </p>
        </div>
      )}

      {r.checkoutStatus === 'desistiu_inicio' && (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800/90 border border-zinc-700/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-400">
              <X className="w-3 h-3 text-zinc-500" />
              DESISTÊNCIA INICIAL (NÃO PREENCHEU)
            </span>
          </div>
          <p className="text-[9.5px] text-zinc-500 leading-tight">
            Abriu a tela de checkout e voltou sem preencher o formulário.
          </p>
        </div>
      )}
    </div>
  );
}

function CheckoutLogsBlock({ logs }: { logs: NonNullable<Row['logsCheckout']> }) {
  // Agrupa logs idênticos (mesmo evento, plano e status) exibindo contador (2x, 3x) quando houver repetição real
  const groupedLogs = logs.reduce<Array<NonNullable<Row['logsCheckout']>[number] & { count: number }>>(
    (acc, log) => {
      const key = `${log.event_name}|${log.plano ?? ''}|${log.pixStatus ?? ''}|${log.erro ?? ''}`;
      const existing = acc.find(
        (item) =>
          `${item.event_name}|${item.plano ?? ''}|${item.pixStatus ?? ''}|${item.erro ?? ''}` === key,
      );
      if (existing) {
        existing.count += 1;
      } else {
        acc.push({ ...log, count: 1 });
      }
      return acc;
    },
    [],
  );

  return (
    <div className="mt-2 space-y-1.5">
      {groupedLogs.map((log, idx) => {
        const isPixGerado = log.event_name === 'checkout_pix_gerado';
        const isPixPago =
          log.event_name === 'checkout_pix_pago' || (isPixGerado && log.pixStatus === 'pago');
        const isPixNaoPago = isPixGerado && log.pixStatus === 'nao_pago';
        const isPixPendente = isPixGerado && (log.pixStatus === 'pendente' || !log.pixStatus);

        return (
          <div key={idx} className="flex items-center gap-1.5 text-[10px] flex-wrap">
            <span className="text-muted-foreground/60 tabular-nums">{hora(log.created_at)}</span>

            {log.event_name === 'begin_checkout' && (
              <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1 rounded uppercase font-bold text-[9px]">
                CHECKOUT INICIADO
              </span>
            )}

            {log.event_name === 'checkout_etapa1_concluida' && (
              <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1 rounded uppercase font-bold text-[9px]">
                ETAPA 1 CONCLUÍDA {log.cidade ? `(${log.cidade}/${log.uf})` : ''}
              </span>
            )}

            {isPixPago && (
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded font-black uppercase text-[9px] shadow-[0_0_8px_rgba(16,185,129,0.25)] flex items-center gap-1">
                <span>PIX PAGO</span>
                <span>✓</span>
              </span>
            )}

            {isPixNaoPago && (
              <span className="bg-zinc-800/80 text-zinc-400 border border-zinc-700/60 px-1.5 py-0.5 rounded uppercase font-semibold text-[9px] opacity-75">
                PIX NÃO PAGO
              </span>
            )}

            {isPixPendente && !isPixPago && (
              <span className="bg-amber-500/10 text-amber-400 border border-amber-500/25 px-1.5 py-0.5 rounded uppercase font-bold text-[9px]">
                PIX PENDENTE
              </span>
            )}

            {log.event_name === 'checkout_cc_enviado' && (
              <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-1 rounded uppercase font-bold text-[9px]">
                CC ENVIADO
              </span>
            )}

            {log.event_name === 'checkout_cc_recusado' && (
              <span className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-1 rounded uppercase font-bold text-[9px]">
                CC RECUSADO
              </span>
            )}

            {log.event_name === 'checkout_cc_aprovado' && (
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded uppercase font-black text-[9px] shadow-[0_0_8px_rgba(16,185,129,0.25)] flex items-center gap-1">
                <span>CC APROVADO</span>
                <span>✓</span>
              </span>
            )}

            {log.plano && (
              <span className="text-muted-foreground ml-1">({log.plano.replace('_', ' ')})</span>
            )}
            {log.count > 1 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-zinc-200 font-bold text-[9px] tabular-nums">
                {log.count}x
              </span>
            )}
            {log.erro && (
              <span className="text-rose-400 ml-1 truncate max-w-[120px]" title={log.erro}>
                - {log.erro}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
