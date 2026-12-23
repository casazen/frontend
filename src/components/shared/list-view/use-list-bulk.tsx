import { useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { getProblemMessage } from '@/lib/api-errors';
import { toastUndo } from '@/lib/toast-undo';
import { ListBulkBar, type ListBulkBarAction } from './list-bulk-bar';
import type { ListState } from './list-state';
import type { ListBulkAction, ListDefinition } from './list-types';

export interface ListBulk {
  enabled: boolean;
  selectedKeys: string[];
  setSelectedKeys: (keys: string[]) => void;
  clear: () => void;
  bar: ReactNode;
  dialog: ReactNode;
}

/** The rows chosen together and what is done to them: a selection lasts as long as the search, the filters and the page it was made on.
 * With `everyPage` the rows of all the pages are here, so turning the page keeps it. */
export function useListBulk<Row>(list: ListDefinition<Row>, shown: readonly Row[], state: ListState, onExport?: (rows: Row[]) => void, everyPage = false): ListBulk {
  const { t } = useTranslation();
  const bulk = list.bulk ?? [];
  const scope = JSON.stringify([state.q, state.chip, state.filters, everyPage ? 1 : state.page]);
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>({ scope, keys: [] });
  if (selection.scope !== scope) setSelection({ scope, keys: [] });
  const present = new Set(shown.map(list.rowKey));
  const selectedKeys = selection.scope === scope ? selection.keys.filter((key) => present.has(key)) : [];
  const selectedRows = shown.filter((row) => selectedKeys.includes(list.rowKey(row)));
  const clear = () => setSelection({ scope, keys: [] });
  const [confirming, setConfirming] = useState<{ action: ListBulkAction<Row>; rows: Row[] } | null>(null);

  const run = async (action: ListBulkAction<Row>, on: Row[]) => {
    if (action.opensPanel) {
      void action.run(on);
      return;
    }
    let outcome: Awaited<ReturnType<ListBulkAction<Row>['run']>>;
    try {
      outcome = await action.run(on);
    } catch (failure) {
      toast.error(getProblemMessage(failure, t) ?? t('listView.bulk.failed'));
      return;
    }
    clear();
    const undo = action.undo;
    if (outcome) {
      if (undo) toastUndo(outcome.title, { description: outcome.description, undo: () => undo(on) });
      else if (outcome.tone === 'warning') toast.warning(outcome.title, { description: outcome.description });
      else toast.success(outcome.title, { description: outcome.description });
      return;
    }
    const message = action.doneMessage?.(on.length) ?? t('listView.bulk.done', { action: action.label, count: on.length });
    if (undo) toastUndo(message, { undo: () => undo(on) });
    else toast.success(message);
  };

  const actions = bulk.flatMap((entry): ListBulkBarAction[] => {
    if (entry === 'export') return onExport ? [{ id: 'export', label: t('listView.bulk.export'), icon: Download, onSelect: () => onExport(selectedRows) }] : [];
    return [{ id: entry.id, label: entry.label, icon: entry.icon, onSelect: () => (entry.confirm ? setConfirming({ action: entry, rows: selectedRows }) : void run(entry, selectedRows)) }];
  });
  const confirm = confirming?.action.confirm;

  return {
    enabled: actions.length > 0,
    selectedKeys,
    setSelectedKeys: (keys) => setSelection({ scope, keys }),
    clear,
    bar: selectedKeys.length > 0 ? <ListBulkBar count={selectedKeys.length} actions={actions} onClear={clear} /> : null,
    dialog: confirming ? (
      <ConfirmationDialog
        open
        onOpenChange={(next) => !next && setConfirming(null)}
        title={typeof confirm?.title === 'function' ? confirm.title(confirming.rows.length) : (confirm?.title ?? '')}
        description={typeof confirm?.description === 'function' ? confirm.description(confirming.rows.length) : (confirm?.description ?? '')}
        confirmLabel={confirm?.confirmLabel}
        variant={confirm?.destructive ? 'destructive' : 'default'}
        onConfirm={() => run(confirming.action, confirming.rows)}
      />
    ) : null,
  };
}
