import { useAppShell } from '@/components/layout/app-shell-context';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Inbox, ListFilter, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { SkeletonList } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { toastUndo } from '@/lib/toast-undo';
import { cn } from '@/lib/utils';
import { ListBoardView } from './list-board';
import { ListBulkBar, type ListBulkBarAction } from './list-bulk-bar';
import { ListCardBody, ListRowBody, SwipeSurface, type BuiltCard } from './list-card';
import { csvFileName, csvSeparatorFor, downloadCsv, listToCsv } from './list-csv';
import { autoCardContent, filterListRows, sortListRows, visibleColumns } from './list-data';
import { ListPagination } from './list-pagination';
import { ListPanel } from './list-panels';
import { ListRowActions } from './list-row-actions';
import { activeFilterCount, isRefined } from './list-state';
import { ListToolbar } from './list-toolbar';
import {
  isDrawerDetail,
  type ListBulkAction,
  type ListCell,
  type ListDefinition,
  type ListMenuEntry,
  type ListMode,
  type ListRowAction,
  type ListSwipeAction,
  type ListViewsScope,
} from './list-types';
import { useListState } from './use-list-state';
import { useReturnFocus } from './use-return-focus';
import { useSavedViews } from './use-saved-views';

export interface ListViewProps<Row> {
  list: ListDefinition<Row>;
  rows: readonly Row[];
  mode?: ListMode;
  isLoading?: boolean;
  isRefreshing?: boolean;
  isError?: boolean;
  error?: unknown;
  errorTitle?: string;
  onRetry?: () => void;
  totalCount?: number;
  /** In `client` mode it splits the rows in pages; what is selected is of all the pages. */
  pageSize?: number;
  chipCounts?: Readonly<Record<string, number | undefined>>;
  viewsScope?: ListViewsScope | null;
  testId?: string;
  className?: string;
  /** What the page has to say about the whole list, between the filters and the rows. */
  notice?: ReactNode;
}

const OPENER =
  'inline-block max-w-full rounded-sm text-left font-semibold text-foreground [overflow-wrap:anywhere] hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const ROW_TONE = {
  urgent: 'shadow-[inset_3px_0_0_0_var(--color-destructive)]',
  done: 'text-foreground/70',
} as const;

function swipeToRowAction(action: ListSwipeAction): ListRowAction {
  return { id: action.id, label: action.label, icon: action.icon, href: action.href, onSelect: action.onSelect, danger: action.tone === 'danger' };
}

const sameAction = (a: ListRowAction, b: { id?: string; label: string }) => (a.id !== undefined && b.id !== undefined ? a.id === b.id : a.label === b.label);

/**
 * The unified list (UI-14): one component for every list of the product, built on `DataView`. A table where there is room and
 * cards on a phone, a search, quick filters, filters in a drawer, views the person can save, columns and order to choose, a CSV
 * of what is on the screen, rows that can be selected for actions on many, the swipe of a card, and a board of columns by
 * state for the lists that have one. What a list is is told once, in a `defineList` definition; this component is the same
 * everywhere.
 *
 * The state (search, quick filter, filters, order, columns, layout, page) is in the address and nowhere else, so Back, a
 * refresh and a shared link give the same list. In `client` mode the list does the searching, filtering and sorting of the
 * rows it is given; in `server` mode it only shows the rows it is given and the page asks its API with the same state
 * (`useListState`).
 *
 * See `README.md` in this folder for an example.
 */
export function ListView<Row>({
  list,
  rows,
  mode = 'client',
  isLoading = false,
  isRefreshing = false,
  isError = false,
  error,
  errorTitle,
  onRetry,
  totalCount,
  pageSize,
  chipCounts,
  viewsScope,
  testId,
  className,
  notice,
}: ListViewProps<Row>) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const listState = useListState(list);
  const { state } = listState;
  const shell = useAppShell();
  const defaultScope = shell?.viewKey ? { userId: shell.viewKey, context: shell.contextKey } : null;
  const savedViews = useSavedViews(list.key, viewsScope === undefined ? defaultScope : viewsScope);
  const detailFocus = useReturnFocus();
  const detailDrawer = useDetailDrawer();

  const isBoard = state.layout === 'board' && Boolean(list.board);
  const columns = useMemo(() => visibleColumns(list, state.columns), [list, state.columns]);

  const chipRows = useMemo(() => (mode === 'client' ? filterListRows(list, rows, state, { ignoreChip: true }) : rows), [mode, list, rows, state]);
  const shown = useMemo(
    () => (mode === 'client' ? sortListRows(list, filterListRows(list, rows, state), state.sort, i18n.language) : rows),
    [mode, list, rows, state, i18n.language],
  );

  const localDetail = list.detail && !isDrawerDetail(list.detail) ? list.detail : undefined;
  const drawerDetail = isDrawerDetail(list.detail) ? list.detail : undefined;
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const detailRow = localDetail && detailKey !== null ? rows.find((row) => list.rowKey(row) === detailKey) : undefined;
  const singleRow = list.singleRow === true;
  const detailAt = detailRow ? shown.indexOf(detailRow) : -1;
  const flat = list.key === 'bookings' || list.key === 'properties';
  const canOpen = Boolean(list.detail || list.rowHref || list.onRowOpen);

  const openRow = (row: Row, from: HTMLElement | null) => {
    if (list.onRowOpen) {
      list.onRowOpen(row);
      return;
    }
    if (drawerDetail) {
      const opened = detailDrawer.open(drawerDetail.drawerKind, drawerDetail.drawerId ? drawerDetail.drawerId(row) : list.rowKey(row), { opener: from });
      if (!opened) {
        // The drawer cannot show this row: its kind is not registered (yet), or the key of the row is not an id that an address can
        // carry. The page of the row, if the list has one; otherwise a word, never a press that does nothing.
        const href = list.rowHref?.(row);
        if (href) void navigate(href);
        else toast.error(t('detailDrawer.cannotOpen'));
      }
      return;
    }
    if (localDetail) {
      detailFocus.remember(from);
      setDetailKey(list.rowKey(row));
      return;
    }
    const href = list.rowHref?.(row);
    if (href) void navigate(href);
  };

  const opener = (row: Row, children: ReactNode): ReactNode => {
    if (list.detail || list.onRowOpen) {
      return (
        <button type="button" data-list-opener="" className={cn(OPENER, flat && 'inline-flex min-h-11 min-w-11 items-center -my-2')} onClick={(event) => openRow(row, event.currentTarget)}>
          {children}
        </button>
      );
    }
    const href = list.rowHref?.(row);
    return href ? (
      <Link to={href} data-list-opener="" className={cn(OPENER, flat && 'inline-flex min-h-11 min-w-11 items-center -my-2')}>
        {children}
      </Link>
    ) : (
      children
    );
  };

  const withOpener = (row: Row, build: (cell: ListCell) => ReactNode, always: boolean): ReactNode => {
    let asked = false;
    const node = build({
      open: (children) => {
        asked = true;
        return opener(row, children);
      },
    });
    return always && canOpen && !asked ? opener(row, node) : node;
  };

  const card = (row: Row): BuiltCard => {
    if (list.card) {
      const content = list.card(row, columns);
      return { content, title: opener(row, content.title) };
    }
    let asked = false;
    const content = autoCardContent(list, columns, row, {
      open: (children) => {
        asked = true;
        return opener(row, children);
      },
    });
    return { content, title: asked ? content.title : opener(row, content.title) };
  };

  const cardForBoard = (row: Row): BuiltCard => {
    const board = list.board;
    if (board?.card) {
      const content = board.card(row);
      return { content, title: opener(row, content.title) };
    }
    return card(row);
  };

  const primaryOf = (row: Row) => list.primaryAction?.(row, canOpen ? () => {
    const from = document.activeElement;
    openRow(row, from instanceof HTMLElement ? from : null);
  } : undefined);

  const menuOf = (row: Row): readonly ListMenuEntry[] => {
    const entries = [...(list.menu?.(row) ?? [])];
    const swipe = list.swipe?.(row);
    const primary = primaryOf(row);
    const extra = [swipe?.right, swipe?.left]
      .filter((action): action is ListSwipeAction => Boolean(action))
      .map(swipeToRowAction)
      .filter((action) => !entries.some((entry) => entry !== 'separator' && sameAction(entry, action)) && !(primary && sameAction(primary, action)));
    if (extra.length === 0) return entries;
    return entries.length > 0 ? [...entries, 'separator', ...extra] : extra;
  };
  const hasRowActions = Boolean(list.primaryAction || list.menu || list.swipe);

  const bulk = list.bulk ?? [];
  const hasBulk = bulk.length > 0 && !isBoard;
  const [selectMode, setSelectMode] = useState(false);
  const selectionScope = JSON.stringify([state.q, state.chip, state.filters, mode === 'server' ? state.page : 1]);
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>({ scope: selectionScope, keys: [] });
  if (selection.scope !== selectionScope) setSelection({ scope: selectionScope, keys: [] });
  const present = new Set(shown.map(list.rowKey));
  const selectedKeys = selection.scope === selectionScope ? selection.keys.filter((key) => present.has(key)) : [];
  const selectedRows = shown.filter((row) => selectedKeys.includes(list.rowKey(row)));
  const clearSelection = () => setSelection({ scope: selectionScope, keys: [] });
  const toggleSelectMode = () => {
    if (selectMode) clearSelection();
    setSelectMode(!selectMode);
  };

  const exportRows = (toExport: readonly Row[]) => {
    downloadCsv(csvFileName(list), listToCsv(columns, toExport, csvSeparatorFor(list, i18n.language)));
    toast.success(t('listView.export.done', { count: toExport.length }));
  };
  const total = mode === 'server' ? (totalCount ?? rows.length) : shown.length;
  const pages = Math.max(1, Math.ceil(total / (pageSize ?? Math.max(total, 1))));
  const page = mode === 'client' ? Math.min(state.page, pages) : state.page;
  const pageRows = mode === 'client' && pageSize ? shown.slice((page - 1) * pageSize, page * pageSize) : shown;
  const exportLabel =
    list.csv === false || shown.length === 0
      ? null
      : mode === 'server' && total > shown.length
        ? t('listView.export.menuPage', { count: shown.length })
        : t('listView.export.menu', { count: shown.length });

  const [confirming, setConfirming] = useState<{ action: ListBulkAction<Row>; rows: Row[] } | null>(null);

  const runBulk = async (action: ListBulkAction<Row>, on: Row[]) => {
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
    clearSelection();
    const undo = action.undo;
    // An action that knows how it went (some rows through, some not: SP-08b) says so; otherwise the default line.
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

  const bulkBarActions: ListBulkBarAction[] = bulk.map((entry) =>
    entry === 'export'
      ? { id: 'export', label: t('listView.bulk.export'), icon: Download, onSelect: () => exportRows(selectedRows) }
      : {
          id: entry.id,
          label: entry.label,
          icon: entry.icon,
          onSelect: () => (entry.confirm ? setConfirming({ action: entry, rows: selectedRows }) : void runBulk(entry, selectedRows)),
        },
  );

  const moveCard = async (row: Row, to: string) => {
    const board = list.board;
    if (!board) return;
    const from = board.columns.find((column) => column.test(row))?.id;
    if (from === to) return;
    let result: Awaited<ReturnType<typeof board.onMove>>;
    try {
      result = await board.onMove(row, to, from);
    } catch (failure) {
      toast.error(getProblemMessage(failure, t) ?? t('listView.board.moveFailed'));
      return;
    }
    if (!result) return;
    if (!result.ok) {
      toast.warning(result.title, { description: result.reason });
      return;
    }
    const title = result.title ?? t('listView.board.moved');
    const undo = result.undo;
    if (undo) toastUndo(title, { description: result.description, undo });
    else toast.success(title, { description: result.description });
  };

  const refined = isRefined(list, state) || state.page > 1;
  const among = list.countedAmong ? rows.filter((row) => list.countedAmong?.(row, state.chip)).length : rows.length;
  const nothingAtAll = !isLoading && !isError && (mode === 'client' ? rows.length === 0 : shown.length === 0 && !refined);
  const noResults = !isLoading && !isError && !nothingAtAll && shown.length === 0;

  const countText = (() => {
    const base = list.countLabel ? list.countLabel(total, state.chip) : t('listView.count', { count: total });
    return mode === 'client' && shown.length !== among ? t('listView.countOf', { base, total: among }) : base;
  })();

  const dataColumns: DataColumn<Row>[] = columns.map((column) => ({
    key: column.id,
    header: column.label,
    align: column.align,
    sortable: Boolean(column.sort),
    rowHeader: column.rowHeader,
    className: column.className,
    cell: (row) => withOpener(row, (cell) => column.render(row, cell), Boolean(column.rowHeader)),
  }));

  let content: ReactNode;
  if (isError && isBoard) {
    content = (
      <div className="p-4">
        <ErrorState title={errorTitle ?? t('listView.loadError')} error={error} onRetry={onRetry} />
      </div>
    );
  } else if (isLoading && isBoard) {
    content = <SkeletonList label={t('dataView.loading')} className="p-4" />;
  } else if (nothingAtAll) {
    const { icon, ...rest } = list.empty;
    content = <EmptyState icon={icon ?? Inbox} {...rest} />;
  } else if (noResults) {
    const ownText = state.q.trim() === '' && activeFilterCount(state) === 0 ? list.noResults?.byChip?.[state.chip] : undefined;
    content = (
      <EmptyState
        icon={SearchX}
        title={ownText?.title ?? list.noResults?.title ?? t('listView.noResults.title')}
        description={ownText?.description ?? list.noResults?.description ?? t('listView.noResults.description')}
        action={{ label: ownText?.actionLabel ?? t('listView.clear'), onClick: listState.clear }}
      />
    );
  } else if (isBoard) {
    content = <ListBoardView list={list} rows={shown} card={cardForBoard} primaryOf={primaryOf} menu={menuOf} onMove={(row, to) => void moveCard(row, to)} dragEnabled={!isPhone} />;
  } else {
    content = (
      <DataView<Row>
        label={list.title}
        rows={pageRows}
        allRowKeys={pageRows === shown ? undefined : [...present]}
        columns={dataColumns}
        rowKey={list.rowKey}
        testId={testId ? `${testId}-rows` : undefined}
        bare
        cardsUntil={list.cardsUntil}
        isLoading={isLoading}
        isError={isError}
        error={error}
        errorTitle={errorTitle ?? t('listView.loadError')}
        onRetry={onRetry}
        sort={state.sort ? { key: state.sort.id, direction: state.sort.direction } : null}
        onSortChange={(sort) => listState.setSort({ id: sort.key, direction: sort.direction })}
        selectable={hasBulk}
        selected={selectedKeys}
        onSelectedChange={(keys) => setSelection({ scope: selectionScope, keys })}
        rowLabel={list.rowLabel}
        cardSelectable={selectMode || list.cardsSelectable === true}
        rowActions={
          hasRowActions
            ? (row) => <ListRowActions primary={primaryOf(row)} menu={menuOf(row)} name={list.rowLabel(row)} inline={list.inlineMenu} />
            : undefined
        }
        rowClassName={(row) => {
          const tone = list.rowTone?.(row);
          return tone ? ROW_TONE[tone] : undefined;
        }}
        rowTestId={(row) => `list-row-${list.rowKey(row)}`}
        onRowClick={canOpen ? (row, event) => openRow(row, event.currentTarget.querySelector<HTMLElement>('[data-list-opener]')) : undefined}
        cardClassName="p-0"
        renderCard={(row) => {
          const swipe = list.swipe?.(row);
          const built = card(row);
          const first = hasRowActions ? primaryOf(row) : null;
          const primary = list.cardMenuOnly ? null : first;
          const rest = hasRowActions ? menuOf(row) : [];
          const menu = list.cardMenuOnly && first ? [first, ...rest] : rest;
          const hasMenu = menu.some((entry) => entry !== 'separator');
          const actions = <ListRowActions primary={primary} menu={menu} name={list.rowLabel(row)} card />;
          if (singleRow) {
            const inMenu = primary && !primary.onPhone && !primary.opensRow ? [primary, ...(hasMenu ? ['separator' as const, ...menu] : [])] : menu;
            return (
              <SwipeSurface right={swipe?.right} left={swipe?.left} enabled={!selectMode}>
                <ListRowBody
                  content={built.content}
                  title={built.title}
                  actions={primary?.onPhone || inMenu.length > 0 ? <ListRowActions primary={primary?.onPhone ? primary : null} menu={inMenu} name={list.rowLabel(row)} /> : null}
                />
              </SwipeSurface>
            );
          }
          return (
            <SwipeSurface right={swipe?.right} left={swipe?.left} enabled={!selectMode}>
              {/* With "⋯" alone the card keeps it at the side of its last line instead of a row of its own. */}
              {!primary && hasMenu ? (
                <div className={cn('flex items-end gap-2 p-4', flat && 'py-3', list.cardMenuOnly && 'items-center gap-1 px-3 py-2')} data-card-menu-only="">
                  <div className="min-w-0 flex-1">
                    <ListCardBody content={built.content} title={built.title} />
                  </div>
                  <div className={cn('shrink-0', !list.cardMenuOnly && '-mb-1.5 -me-2')}>{actions}</div>
                </div>
              ) : (
                <div className={cn('p-4', flat && 'py-3')}>
                  <ListCardBody content={built.content} title={built.title} />
                  {primary || hasMenu ? <div className="mt-3">{actions}</div> : null}
                </div>
              )}
            </SwipeSurface>
          );
        }}
      />
    );
  }

  const showCount = !isLoading && !isError && !nothingAtAll;
  const inCard = list.key === 'properties';
  const count = showCount ? (
    <p
      role="status"
      aria-live="polite"
      className={cn('flex items-center gap-2 border-b text-sm font-semibold tabular-nums', inCard ? 'px-4 py-3 md:px-5 md:py-4 md:text-base' : 'bg-surface-2 px-4 py-2')}
      data-testid="list-count"
    >
      {inCard ? null : <ListFilter aria-hidden="true" className="size-4 shrink-0 text-primary-text" />}
      {countText}
    </p>
  ) : null;

  return (
    <section
      aria-label={list.title}
      aria-busy={isRefreshing || isLoading || undefined}
      data-testid={testId}
      className={cn('min-w-0 text-card-foreground', flat
        ? '[&_button]:min-h-11 [&_button]:min-w-11 [&_[data-no-swipe]_a]:min-h-11'
        : singleRow ? 'space-y-4' : 'overflow-clip rounded-lg border bg-card', className)}
    >
      {nothingAtAll ? null : (
        <ListToolbar
          list={list}
          listState={listState}
          rows={rows}
          chipRows={chipRows}
          chipCounts={chipCounts}
          mode={mode}
          savedViews={savedViews}
          exportLabel={exportLabel}
          onExport={() => exportRows(shown)}
          hasBulk={hasBulk && !list.cardsSelectable}
          selectMode={selectMode}
          onToggleSelectMode={toggleSelectMode}
        />
      )}

      {singleRow && showCount ? <p role="status" aria-live="polite" className="sr-only" data-testid="list-count">{countText}</p> : inCard ? null : count}

      {notice}

      {hasBulk && selectedKeys.length > 0 ? <ListBulkBar count={selectedKeys.length} actions={bulkBarActions} onClear={clearSelection} /> : null}

      <div className={cn('min-w-0 transition-opacity', flat && 'overflow-clip border-b bg-card', inCard && 'rounded-lg border', singleRow && 'overflow-clip rounded-lg border bg-card [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th[scope=row]]:py-2', isRefreshing && 'opacity-60')}>
        {inCard ? count : null}
        {content}
        {singleRow && showCount && shown.length > 0 ? (
          <div className="flex border-t px-4 py-2.5 text-[13px] text-muted-foreground">
            <ListPagination page={page} pageSize={pageSize ?? Math.max(total, 1)} totalCount={total} onPageChange={listState.setPage} total={countText} />
          </div>
        ) : null}
      </div>

      {!singleRow && showCount && mode === 'server' && pageSize ? (
        <div className="flex justify-end border-t bg-surface-2 px-4 py-3">
          <ListPagination page={state.page} pageSize={pageSize} totalCount={total} onPageChange={listState.setPage} />
        </div>
      ) : null}

      {localDetail && detailRow ? (
        <ListPanel
          open
          onOpenChange={(next) => !next && setDetailKey(null)}
          title={localDetail.title(detailRow)}
          description={localDetail.description?.(detailRow) ?? t('listView.detail.description')}
          onCloseAutoFocus={detailFocus.onCloseAutoFocus}
          testId="list-detail-panel"
          wide
          eyebrow={localDetail.eyebrow?.(detailRow)}
          status={localDetail.status?.(detailRow)}
          nav={Boolean(localDetail.eyebrow)}
          onPrevious={detailAt > 0 ? () => setDetailKey(list.rowKey(shown[detailAt - 1])) : undefined}
          onNext={detailAt >= 0 && detailAt < shown.length - 1 ? () => setDetailKey(list.rowKey(shown[detailAt + 1])) : undefined}
          footer={localDetail.footer ? localDetail.footer(detailRow, { close: () => setDetailKey(null) }) :
            localDetail.pageHref?.(detailRow) ? (
              <Button asChild variant="outline">
                <Link to={localDetail.pageHref(detailRow) ?? ''}>{t('listView.detail.openPage')}</Link>
              </Button>
            ) : undefined
          }
        >
          {localDetail.render(detailRow, { close: () => setDetailKey(null) })}
        </ListPanel>
      ) : null}

      {confirming ? (
        <ConfirmationDialog
          open
          onOpenChange={(next) => !next && setConfirming(null)}
          title={typeof confirming.action.confirm?.title === 'function' ? confirming.action.confirm.title(confirming.rows.length) : (confirming.action.confirm?.title ?? '')}
          description={
            typeof confirming.action.confirm?.description === 'function'
              ? confirming.action.confirm.description(confirming.rows.length)
              : (confirming.action.confirm?.description ?? '')
          }
          confirmLabel={confirming.action.confirm?.confirmLabel}
          variant={confirming.action.confirm?.destructive ? 'destructive' : 'default'}
          onConfirm={() => runBulk(confirming.action, confirming.rows)}
        />
      ) : null}
    </section>
  );
}
