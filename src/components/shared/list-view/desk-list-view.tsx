import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpDown, Bookmark, Columns3, Filter, Inbox, Search, SearchX, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppShell } from '@/components/layout/app-shell-context';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { SkeletonTable } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { toastUndo } from '@/lib/toast-undo';
import { visibleColumns } from './list-data';
import { ListColumnsDialog, ListDeleteViewsDialog, ListFilterPanel, ListSaveViewDialog, ListSortDialog } from './list-panels';
import { ListPagination } from './list-pagination';
import { ListRowActions } from './list-row-actions';
import { activeFilterCount, isRefined, isSameView, readListState, viewQuery } from './list-state';
import { isDrawerDetail, type ListDefinition, type ListRowAction, type ListViewsScope } from './list-types';
import type { ListViewProps } from './list-view';
import { useListBulk } from './use-list-bulk';
import { useListState } from './use-list-state';
import { useReturnFocus } from './use-return-focus';
import { useSavedViews } from './use-saved-views';

export const DESK_SEARCH_DEBOUNCE_MS = 350;

export interface DeskCard {
  title: string;
  end?: ReactNode;
  lines: readonly ReactNode[];
  pill: ReactNode;
}

export interface DeskListViewProps<Row> extends Pick<
  ListViewProps<Row>,
  'rows' | 'isLoading' | 'isRefreshing' | 'isError' | 'error' | 'errorTitle' | 'onRetry' | 'totalCount' | 'pageSize' | 'chipCounts' | 'testId'
> {
  list: ListDefinition<Row>;
  viewsScope?: ListViewsScope | null;
  card: (row: Row) => DeskCard;
  /** The cells of the row under the last one, in the order of the columns shown (the first one is its header). */
  total?: { label: ReactNode; values: Readonly<Record<string, ReactNode>> };
  /** What the count under the table says. */
  countText?: (shown: number, total: number) => string;
  idleText?: string;
  /** The name of the column of the actions; `null` keeps it for screen readers only. */
  actionLabel?: string | null;
  actionClassName?: string;
  /** The search has fewer words on a phone. */
  shortSearch?: string;
  /** `false` leaves the card of a phone without a button: the row itself opens it. */
  phoneAction?: boolean;
  selectedKey?: string | null;
}

function DeskSearch({ narrow, label, placeholder, shortPlaceholder, value, onCommit }: { narrow: boolean; label: string; placeholder: string; shortPlaceholder?: string; value: string; onCommit: (q: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setDraft(value);
      setSent(value);
    }
  }
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    if (draft === sent) return;
    const timer = setTimeout(() => {
      setSent(draft);
      commit.current(draft);
    }, DESK_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, sent]);

  return (
    <form
      role="search"
      className={cn('relative min-w-0 max-md:flex-1', narrow ? 'md:w-52' : 'md:w-70')}
      onSubmit={(event) => {
        event.preventDefault();
        if (draft === sent) return;
        setSent(draft);
        onCommit(draft);
      }}
    >
      <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="search"
        name="q"
        autoComplete="off"
        value={draft}
        placeholder={shortPlaceholder ?? placeholder}
        onChange={(event) => setDraft(event.target.value)}
        className="h-10 w-full rounded-md border border-input bg-card pe-3 ps-9.5 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
      />
    </form>
  );
}

const PILL =
  'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 max-md:min-h-11 max-md:text-[13px]';
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="menuitem"]';

/**
 * A list of `defineList` drawn as the mockup of the requests: one row of controls (search, quick filters, «Filtri»), a table whose last
 * column always is the one thing to do, one line of totals and the count. The state lives in the address exactly as in `ListView`; order,
 * columns and saved views are inside «Filtri», so that the row above the table has one kind of filter only.
 */
export function DeskListView<Row>({
  list,
  rows,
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
  card,
  total: totalRow,
  countText,
  idleText,
  actionLabel,
  actionClassName = 'w-49',
  shortSearch,
  phoneAction = true,
  selectedKey,
  testId,
}: DeskListViewProps<Row>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listState = useListState(list);
  const { state } = listState;
  const drawer = useDetailDrawer();
  const shell = useAppShell();
  const savedViews = useSavedViews(list.key, viewsScope === undefined ? (shell?.viewKey ? { userId: shell.viewKey, context: shell.contextKey } : null) : viewsScope);
  const focus = useReturnFocus();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<'filters' | 'sort' | 'columns' | 'save-view' | 'delete-views' | null>(null);
  const columns = useMemo(() => visibleColumns(list, state.columns), [list, state.columns]);
  const total = totalCount ?? rows.length;
  const bulk = useListBulk(list, rows, state);
  const allKeys = rows.map(list.rowKey);
  const allSelected = allKeys.length > 0 && bulk.selectedKeys.length === allKeys.length;
  const pick = (row: Row) => (
    <Checkbox
      aria-label={`${t('dataView.selectRow')}: ${list.rowLabel(row)}`}
      checked={bulk.selectedKeys.includes(list.rowKey(row))}
      onCheckedChange={(checked) => bulk.setSelectedKeys(checked === true ? [...bulk.selectedKeys, list.rowKey(row)] : bulk.selectedKeys.filter((key) => key !== list.rowKey(row)))}
    />
  );
  const nFilters = activeFilterCount(state);
  const nothingAtAll = !isLoading && !isError && rows.length === 0 && !(isRefined(list, state) || state.page > 1);
  const openPanel = (name: typeof panel) => {
    focus.remember(filtersButton.current);
    setPanel(name);
  };
  const closePanel = (next: boolean) => !next && setPanel(null);

  const openRow = (row: Row, from: HTMLElement | null) => {
    const href = list.rowHref?.(row);
    if (isDrawerDetail(list.detail) && drawer.open(list.detail.drawerKind, list.detail.drawerId?.(row) ?? list.rowKey(row), { opener: from })) return;
    if (href) void navigate(href);
    else toast.error(t('detailDrawer.cannotOpen'));
  };
  const opener = (row: Row, children: ReactNode, className?: string) => (
    <button
      type="button"
      data-list-opener=""
      className={cn('max-w-full text-start font-semibold wrap-break-word focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className ?? 'border-b border-border-strong hover:border-foreground')}
      onClick={(event) => openRow(row, event.currentTarget)}
    >
      {children}
    </button>
  );
  const clickRow = (row: Row, event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
    openRow(row, event.currentTarget.querySelector<HTMLElement>('[data-list-opener]'));
  };
  const primaryOf = (row: Row): ListRowAction | null => {
    const action = list.primaryAction?.(row, () => openRow(row, document.activeElement instanceof HTMLElement ? document.activeElement : null));
    return action ? { ...action, icon: undefined, variant: action.variant ?? 'outline' } : null;
  };

  const toolbar = nothingAtAll ? null : (
    <div className="flex flex-wrap items-center gap-2 max-md:gap-2.5" data-testid="list-toolbar">
      <div className="contents max-md:flex max-md:w-full max-md:gap-2">
        {list.search ? <DeskSearch narrow={(list.chips?.length ?? 0) > 5} label={list.search.label} placeholder={list.search.placeholder} shortPlaceholder={shortSearch} value={state.q} onCommit={(q) => listState.setQ(q, { typing: true })} /> : null}
        {list.filters?.length ? (
          <button ref={filtersButton} type="button" aria-haspopup="dialog" className={cn(PILL, 'border-(--stone-400) bg-card hover:bg-surface-2 md:order-last md:ms-auto')} onClick={() => openPanel('filters')} data-testid="list-filters-button">
            <Filter aria-hidden="true" className="size-3.5" />
            {nFilters > 0 ? t('listView.filters.buttonCount', { count: nFilters }) : t('listView.filters.button')}
          </button>
        ) : null}
      </div>
      {list.chips?.length ? (
        <div role="group" aria-label={t('listView.chips.label')} className="flex min-w-0 flex-wrap gap-2 max-md:-mx-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4 max-md:py-0.5 max-md:[scrollbar-width:none]" data-testid="list-chips">
          {list.chips.map((chip) => {
            const active = state.chip === chip.id;
            const count = chipCounts?.[chip.id];
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                title={chip.hint}
                data-testid={`list-chip-${chip.id}`}
                className={cn(PILL, active ? 'border-(--ink-700) bg-(--ink-700) text-white' : 'border-(--stone-400) bg-card hover:bg-surface-2')}
                onClick={() => listState.setChip(chip.id)}
              >
                {chip.label}
                {count === undefined ? null : (
                  <>
                    <span aria-hidden="true" className="tabular-nums">{count}</span>
                    <span className="sr-only">{t('listView.chips.count', { count })}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  const labelOf = (id: string, value: string) => {
    const filter = list.filters?.find((entry) => entry.id === id);
    if (!filter) return value;
    if (filter.type === 'date') return `${filter.label}: ${value.replace('..', ' – ')}`;
    const options = typeof filter.options === 'function' ? filter.options(rows) : filter.options;
    return `${filter.label}: ${options.find((option) => option.value === value)?.label ?? value}`;
  };

  let content: ReactNode;
  if (isError) {
    content = <div className="rounded-lg border bg-card"><ErrorState title={errorTitle ?? t('listView.loadError')} error={error} onRetry={onRetry} /></div>;
  } else if (isLoading) {
    content = <div className="overflow-clip rounded-lg border bg-card"><SkeletonTable label={t('dataView.loading')} columns={5} /></div>;
  } else if (nothingAtAll) {
    const { icon, ...rest } = list.empty;
    content = <div className="rounded-lg border bg-card"><EmptyState icon={icon ?? Inbox} {...rest} /></div>;
  } else if (rows.length === 0) {
    content = (
      <div className="rounded-lg border bg-card">
        <EmptyState icon={SearchX} title={list.noResults?.title ?? t('listView.noResults.title')} description={list.noResults?.description ?? t('listView.noResults.description')} action={{ label: t('desk.showAll'), onClick: listState.clear }} />
      </div>
    );
  } else {
    const hasActions = Boolean(list.primaryAction || list.menu);
    const hasMenu = Boolean(list.menu);
    content = (
      <>
        <div className="hidden overflow-x-auto overflow-y-clip rounded-lg border bg-card xl:block">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <caption className="sr-only">{list.title}</caption>
            <thead>
              <tr className="bg-surface-2 text-xs text-foreground/75">
                {bulk.enabled ? (
                  <th scope="col" className="w-10 border-b py-2.5 ps-3 text-start">
                    <Checkbox aria-label={t('dataView.selectAll')} checked={allSelected ? true : bulk.selectedKeys.length > 0 ? 'indeterminate' : false} onCheckedChange={(checked) => bulk.setSelectedKeys(checked === true ? allKeys : [])} />
                  </th>
                ) : null}
                {columns.map((column) => {
                  const sorted = state.sort?.id === column.id ? state.sort.direction : undefined;
                  return (
                    <th key={column.id} scope="col" aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined} className={cn('border-b px-3 py-2.5 font-semibold', column.align === 'end' ? 'text-end' : 'text-start', column.className)}>
                      {column.label}
                    </th>
                  );
                })}
                {hasActions ? <th scope="col" colSpan={hasMenu ? 2 : 1} className="border-b px-3 py-2.5 text-start font-semibold">{actionLabel === null ? <span className="sr-only">{t('dataView.rowActions')}</span> : actionLabel ?? t('desk.action')}</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = list.rowKey(row);
                const action = primaryOf(row);
                const selected = key === (selectedKey ?? (isDrawerDetail(list.detail) && drawer.current?.kind === list.detail.drawerKind ? drawer.current.id : null));
                return (
                  <tr
                    key={key}
                    data-testid={`list-row-${key}`}
                    data-selected={selected || undefined}
                    className={cn('cursor-pointer hover:bg-surface-2/70 [&:not(:last-child)>*]:border-b [&>*]:border-muted', selected && 'bg-primary-soft/40 [&>*:first-child]:shadow-[inset_3px_0_0_0_var(--color-primary)]')}
                    onClick={(event) => clickRow(row, event)}
                  >
                    {bulk.enabled ? <td className="w-10 py-2.5 ps-3 align-middle">{pick(row)}</td> : null}
                    {columns.map((column) => {
                      let asked = false;
                      const node = column.render(row, { open: (children) => { asked = true; return opener(row, children); } });
                      const className = cn('px-3 py-2.5 align-middle font-normal', column.align === 'end' ? 'whitespace-nowrap text-end tabular-nums' : 'text-start', column.className);
                      return column.rowHeader ? <th key={column.id} scope="row" className={className}>{asked ? node : opener(row, node)}</th> : <td key={column.id} className={className}>{node}</td>;
                    })}
                    {hasActions ? (
                      <td className={cn('px-3 py-2.5 align-middle', hasMenu && 'pe-1')}>
                        <span className={cn('block', actionClassName)}>
                          {action ? <DeskRowButton action={action} /> : <span className="text-[13px] text-muted-foreground">{idleText ?? t('desk.nothingToDo')}</span>}
                        </span>
                      </td>
                    ) : null}
                    {hasMenu ? <td className="w-13 py-1 pe-1.5 align-middle text-muted-foreground"><ListRowActions menu={list.menu?.(row)} name={list.rowLabel(row)} /></td> : null}
                  </tr>
                );
              })}
            </tbody>
            {totalRow ? (
              <tfoot>
                <tr className="bg-background font-bold" data-testid="desk-total">
                  {bulk.enabled ? <td className="border-t border-border-strong" /> : null}
                  {columns.map((column, index) =>
                    index === 0 ? (
                      <th key={column.id} scope="row" className="border-t border-border-strong px-3 py-2.5 text-start">{totalRow.label}</th>
                    ) : (
                      <td key={column.id} className={cn('border-t border-border-strong px-3 py-2.5', column.align === 'end' && 'whitespace-nowrap text-end tabular-nums')}>{totalRow.values[column.id]}</td>
                    ),
                  )}
                  {hasActions ? <td colSpan={hasMenu ? 2 : 1} className="border-t border-border-strong" /> : null}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>

        <ul aria-label={list.title} className="divide-y divide-muted overflow-clip rounded-[10px] border bg-card xl:hidden">
          {rows.map((row) => {
            const key = list.rowKey(row);
            const built = card(row);
            const action = primaryOf(row) ?? { label: t('desk.open'), variant: 'outline' as const, onSelect: () => openRow(row, null) };
            return (
              <li key={key} className="space-y-1.5 px-3 py-2.5 text-sm" data-testid={`list-row-${key}`} onClick={(event) => clickRow(row, event)}>
                <div className="flex items-baseline justify-between gap-3">
                  {bulk.enabled ? <span className="self-center">{pick(row)}</span> : null}
                  {opener(row, built.title, bulk.enabled ? 'flex-1' : '')}
                  {built.end ? <span className="shrink-0 whitespace-nowrap font-bold tabular-nums">{built.end}</span> : null}
                </div>
                {built.lines.map((line, index) => (line ? <p key={index} className="text-xs text-muted-foreground wrap-break-word">{line}</p> : null))}
                <div className="flex items-center justify-between gap-2">
                  {built.pill}
                  {phoneAction ? <span className="w-36.5 shrink-0"><DeskRowButton action={'shortLabel' in action && action.shortLabel ? { ...action, label: action.shortLabel } : action} /></span> : null}
                </div>
              </li>
            );
          })}
          {totalRow ? (
            <li className="flex justify-between gap-3 bg-background px-3 py-3 text-sm font-bold" data-testid="desk-total-card">
              <span>{totalRow.label}</span>
              <span className="text-end tabular-nums">{Object.values(totalRow.values)}</span>
            </li>
          ) : null}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" aria-live="polite" className="text-[13px] text-muted-foreground" data-testid="list-count">
            {countText ? countText(rows.length, total) : list.countLabel ? list.countLabel(total, state.chip) : t('listView.count', { count: total })}
          </p>
          {pageSize && total > pageSize ? <ListPagination page={state.page} pageSize={pageSize} totalCount={total} onPageChange={listState.setPage} /> : null}
        </div>
      </>
    );
  }

  const tags = [
    ...(state.q.trim() ? [{ id: 'q', text: t('listView.tags.search', { q: state.q.trim() }), remove: () => listState.setQ('') }] : []),
    ...Object.entries(state.filters).map(([id, value]) => ({
      id,
      text: labelOf(id, value),
      remove: () => listState.setFilters(Object.fromEntries(Object.entries(state.filters).filter(([other]) => other !== id))),
    })),
  ];

  return (
    <section aria-label={list.title} aria-busy={isRefreshing || isLoading || undefined} className="min-w-0 space-y-5 max-md:space-y-2.5" data-testid={testId}>
      {toolbar}
      {tags.length > 0 ? (
        <div role="group" aria-label={t('listView.tags.label')} className="flex flex-wrap items-center gap-1.5" data-testid="list-tags">
          {tags.map((tag) => (
            <button key={tag.id} type="button" onClick={tag.remove} aria-label={t('listView.tags.remove', { text: tag.text })} className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-sm bg-muted py-1 ps-3 pe-2 text-sm font-medium pointer-coarse:min-h-11">
              <span className="min-w-0 wrap-break-word text-start">{tag.text}</span>
              <X aria-hidden="true" className="size-3.5 shrink-0 opacity-70" />
            </button>
          ))}
          <Button type="button" variant="link" size="sm" onClick={listState.clear} data-testid="list-clear">{t('listView.clear')}</Button>
        </div>
      ) : null}
      {bulk.enabled ? bulk.bar : null}
      <div className={cn('min-w-0 space-y-3 transition-opacity', isRefreshing && 'opacity-60')} data-testid={testId ? `${testId}-rows` : undefined}>{content}</div>

      <ListFilterPanel
        list={list}
        rows={rows}
        state={state}
        mode="server"
        open={panel === 'filters'}
        onOpenChange={closePanel}
        onApply={listState.setFilters}
        onCloseAutoFocus={focus.onCloseAutoFocus}
        extra={
          <section className="mt-6 space-y-2 border-t pt-4" aria-label={t('desk.listOptions')}>
            <h3 className="text-sm font-semibold">{t('desk.listOptions')}</h3>
            <div className="flex flex-wrap gap-2">
              {list.columns.some((column) => column.sort) ? <Button type="button" variant="outline" size="sm" onClick={() => openPanel('sort')} data-testid="desk-sort"><ArrowUpDown aria-hidden="true" className="size-4" />{t('listView.more.sort')}</Button> : null}
              {list.columns.some((column) => !column.always) ? <Button type="button" variant="outline" size="sm" onClick={() => openPanel('columns')} data-testid="desk-columns"><Columns3 aria-hidden="true" className="size-4" />{t('listView.more.columns')}</Button> : null}
              {savedViews.enabled ? <Button type="button" variant="outline" size="sm" onClick={() => openPanel('save-view')} data-testid="desk-save-view"><Bookmark aria-hidden="true" className="size-4" />{t('listView.views.saveItem')}</Button> : null}
              {savedViews.views.length > 0 ? <Button type="button" variant="ghost" size="sm" onClick={() => openPanel('delete-views')}>{t('listView.views.deleteItem')}</Button> : null}
            </div>
            {savedViews.views.map((view) => (
              <Button
                key={view.id}
                type="button"
                variant={isSameView(list, readListState(list, new URLSearchParams(view.query)), state) ? 'soft' : 'ghost'}
                block
                className="justify-start"
                onClick={() => {
                  listState.applyQuery(view.query);
                  setPanel(null);
                }}
              >
                {view.name}
              </Button>
            ))}
          </section>
        }
      />
      <ListColumnsDialog list={list} state={state} open={panel === 'columns'} onOpenChange={closePanel} onApply={listState.setColumns} onCloseAutoFocus={focus.onCloseAutoFocus} />
      <ListSortDialog list={list} state={state} open={panel === 'sort'} onOpenChange={closePanel} onApply={listState.setSort} onCloseAutoFocus={focus.onCloseAutoFocus} />
      <ListSaveViewDialog open={panel === 'save-view'} onOpenChange={closePanel} query={viewQuery(list, state)} onSave={savedViews.save} onSaved={(name) => toast.success(t('listView.views.saved', { name }))} onCloseAutoFocus={focus.onCloseAutoFocus} />
      <ListDeleteViewsDialog
        open={panel === 'delete-views'}
        onOpenChange={closePanel}
        views={savedViews.views}
        onDelete={(view, index) => {
          savedViews.remove(view.id);
          toastUndo(t('listView.views.deleted', { name: view.name }), { undo: () => savedViews.restore(view, index) });
        }}
        onCloseAutoFocus={focus.onCloseAutoFocus}
      />
      {bulk.dialog}
    </section>
  );
}

function DeskRowButton({ action }: { action: ListRowAction }) {
  return (
    <span className="block [&>div]:block [&_a]:w-full [&_button]:w-full [&_a]:text-[13px] [&_button]:text-[13px] [&_a]:bg-card [&_button]:bg-card">
      <ListRowActions primary={action} name={action.label} />
    </span>
  );
}
