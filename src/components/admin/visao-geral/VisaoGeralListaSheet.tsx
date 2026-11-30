import { BarChart3, Loader2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { CARD_TITLES, type CardId, type Row } from './visaoGeralTypes';
import { VisaoGeralListaRow } from './VisaoGeralListaRow';

interface VisaoGeralListaSheetProps {
  open: CardId | null;
  onClose: () => void;
  rotuloPeriodo: string;
  loading: boolean;
  rows: Row[];
  filteredRows: Row[];
  novosKeys: Set<string>;
  filtroCheckout: 'todos' | 'pagos' | 'recusados' | 'abandonos';
  setFiltroCheckout: (f: 'todos' | 'pagos' | 'recusados' | 'abandonos') => void;
  filtroUser: 'gratuitos' | 'assinantes' | 'todos';
  setFiltroUser: (u: 'gratuitos' | 'assinantes' | 'todos') => void;
  onOpenTotais: () => void;
  onSelectDossie: (row: Row) => void;
}

export default function VisaoGeralListaSheet({
  open,
  onClose,
  rotuloPeriodo,
  loading,
  rows,
  filteredRows,
  novosKeys,
  filtroCheckout,
  setFiltroCheckout,
  filtroUser,
  setFiltroUser,
  onOpenTotais,
  onSelectDossie,
}: VisaoGeralListaSheetProps) {
  return (
    <Sheet open={!!open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl h-[90vh] max-h-[90vh] overflow-y-auto p-0 bg-background border-border"
      >
        <SheetHeader className="sticky top-0 z-20 px-4 pt-4 pb-3 border-b border-border/50 bg-background/95 backdrop-blur-md text-left">
          <div className="flex items-center justify-between gap-2.5 pr-12">
            <div className="min-w-0">
              <SheetTitle className="font-display text-base font-bold text-foreground truncate">
                {open ? `${CARD_TITLES[open]} · ${rotuloPeriodo}` : ''}
              </SheetTitle>
              <p className="font-body text-[11.5px] text-muted-foreground mt-0.5 tabular-nums">
                {loading
                  ? 'Carregando…'
                  : `${filteredRows.length} registro${filteredRows.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTotais}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 font-body text-[12px] font-semibold text-primary hover:bg-primary/20 active:bg-primary/30 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Totais
            </button>
          </div>

          {open === 'viu_planos' && (
            <div className="flex bg-secondary/50 p-1 rounded-xl mt-3 w-full gap-1 overflow-x-auto scrollbar-none">
              {(['todos', 'pagos', 'recusados', 'abandonos'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFiltroCheckout(f)}
                  className={cn(
                    'flex-1 text-[11px] font-semibold py-1.5 px-2 rounded-lg transition-all whitespace-nowrap cursor-pointer',
                    filtroCheckout === f
                      ? 'bg-background shadow-sm text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f === 'todos' && `Todos (${rows.length})`}
                  {f === 'pagos' && `Pagos (${rows.filter((r) => r.checkoutStatus === 'pago').length})`}
                  {f === 'recusados' &&
                    `Recusados (${rows.filter((r) => r.checkoutStatus === 'recusado').length})`}
                  {f === 'abandonos' &&
                    `Abandonos (${rows.filter((r) => r.checkoutStatus === 'etapa2_parou' || r.checkoutStatus === 'desistiu_inicio').length})`}
                </button>
              ))}
            </div>
          )}

          {(open === 'online' || open === 'online5m') && (
            <div className="flex bg-secondary/50 p-1 rounded-xl mt-3 w-full">
              {(['gratuitos', 'assinantes', 'todos'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFiltroUser(t)}
                  className={cn(
                    'flex-1 text-[11.5px] font-semibold py-1.5 rounded-lg transition-all cursor-pointer tabular-nums',
                    filtroUser === t
                      ? 'bg-background shadow-sm text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t === 'gratuitos' &&
                    `Gratuitos (${rows.filter((r) => !r.isPremium && !r.isAdmin).length})`}
                  {t === 'assinantes' && `Assinantes (${rows.filter((r) => r.isPremium).length})`}
                  {t === 'todos' && `Todos (${rows.length})`}
                </button>
              ))}
            </div>
          )}
        </SheetHeader>

        <div className="p-3 pb-[calc(4.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] max-w-5xl mx-auto">
          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : filteredRows.length === 0 ? (
            <p className="font-body text-sm text-muted-foreground text-center py-10">
              Nenhum registro encontrado.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredRows.map((r) => (
                <VisaoGeralListaRow
                  key={r.key}
                  row={r}
                  open={open}
                  isNew={novosKeys.has(r.key)}
                  onSelect={onSelectDossie}
                />
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
