import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Bookmark, Columns3, Download, LayoutList, ListChecks, MoreHorizontal, Search, SlidersHorizontal, ArrowUpDown, Funnel, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { toastUndo } from '@/lib/toast-undo';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { chipCount, resolveOptions } from './list-data';
import { activeFilterCount, isSameView, parseDateRange, parseMultiValue, presetToState, readListState, viewQuery } from './list-state';
import { ListColumnsDialog, ListDeleteViewsDialog, ListFilterPanel, ListSaveViewDialog, ListSortDialog } from './list-panels';
import { useReturnFocus } from './use-return-focus';
import type { ListDefinition, ListFilter, ListMode } from './list-types';
import type { UseListState } from './use-list-state';
import type { UseSavedViews } from './use-saved-views';

/** The title of a group in a menu: `foreground/70`, because the `muted-foreground` of the label is 4.36:1 on white and a text needs 4.5:1. */
const MENU_LABEL = 'text-foreground/70';

const ROUND_CONTROL = 'rounded-full h-10! bg-card px-3.5 max-md:h-11! max-md:text-[0.8125rem]';

export const SEARCH_DEBOUNCE_MS = 350;

interface SearchBoxProps {
  label: string;
  placeholder: string;
  value: string;
  onCommit: (q: string) => void;
}

function SearchBox({ label, placeholder, value, onCommit }: SearchBoxProps) {
  const inputId = useId();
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
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, sent]);

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 basis-60 md:max-w-md"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (draft !== sent) {
          setSent(draft);
          onCommit(draft);
        }
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/60" aria-hidden="true" />
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Input
        id={inputId}
        type="search"
        name="q"
        value={draft}
        placeholder={placeholder}
        autoComplete="off"
        className="min-h-11 rounded-md bg-card pl-9"
        onChange={(event) => setDraft(event.target.value)}
      />
    </form>
  );
}

function filterTagText<Row>(filter: ListFilter<Row>, value: string, rows: readonly Row[], t: TFunction, language: string): string {
  if (filter.type === 'date') {
    const { from, to } = parseDateRange(value);
    const show = (date: string) => formatStayDate(date, language, { day: 'numeric', month: 'short', year: 'numeric' });
    const text = from && to ? t('listView.filters.rangeBoth', { from: show(from), to: show(to) }) : from ? t('listView.filters.rangeFrom', { date: show(from) }) : t('listView.filters.rangeTo', { date: show(to ?? '') });
    return `${filter.label}: ${text}`;
  }
  const options = resolveOptions(filter.options, rows);
  const labelOf = (id: string) => options.find((option) => option.value === id)?.label ?? id;
  const text = filter.type === 'multi' ? parseMultiValue(value).map(labelOf).join(', ') : labelOf(value);
  return `${filter.label}: ${text}`;
}

type PanelName = 'filters' | 'columns' | 'sort' | 'save-view' | 'delete-views';

export interface ListToolbarProps<Row> {
  list: ListDefinition<Row>;
  listState: UseListState;
  rows: readonly Row[];
  chipRows: readonly Row[];
  chipCounts?: Readonly<Record<string, number | undefined>>;
  mode: ListMode;
  savedViews: UseSavedViews;
  exportLabel: string | null;
  onExport: () => void;
  hasBulk: boolean;
  selectMode: boolean;
  onToggleSelectMode: () => void;
}

export function ListToolbar<Row>({
  list,
  listState,
  rows,
  chipRows,
  chipCounts,
  mode,
  savedViews,
  exportLabel,
  onExport,
  hasBulk,
  selectMode,
  onToggleSelectMode,
}: ListToolbarProps<Row>) {
  const { t, i18n } = useTranslation();
  const { state } = listState;
  const [panel, setPanel] = useState<PanelName | null>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const viewsButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);

  const chips = list.chips ?? [];
  const bookings = list.key === 'bookings';
  const oneRow = list.key === 'properties';
  const invoiceStatus = list.key === 'platform-invoices';
  const statusBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = statusBar.current;
    if (!bar) return;
    const revealStatus = () => {
      if (bar.scrollWidth <= bar.clientWidth) return;
      const active = bar.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!active) return;
      const { left, right } = active.getBoundingClientRect();
      const bounds = bar.getBoundingClientRect();
      if (left < bounds.left) bar.scrollLeft += left - bounds.left;
      if (right > bounds.right) bar.scrollLeft += right - bounds.right;
    };
    revealStatus();
    const observer = new ResizeObserver(revealStatus);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [state.chip, i18n.language]);
  const compact = oneRow || bookings;
  const nFilters = activeFilterCount(state);
  const presets = list.views ?? [];
  const sortable = list.columns.some((column) => column.sort);
  const canChooseColumns = list.columns.some((column) => !column.always);

  const presetNow = presets.find((view) => isSameView(list, presetToState(list, view.state), state));
  const savedNow = savedViews.views.find((view) => isSameView(list, readListState(list, new URLSearchParams(view.query)), state));
  const viewNow = presetNow ? `preset:${presetNow.id}` : savedNow ? `saved:${savedNow.id}` : '';

  const open = (name: PanelName, from: HTMLElement | null) => {
    remember(from);
    setPanel(name);
  };

  const tags = [
    ...(state.q.trim() ? [{ id: 'q', text: t('listView.tags.search', { q: state.q.trim() }), remove: () => listState.setQ('') }] : []),
    ...(list.filters ?? []).flatMap((filter) => {
      const value = state.filters[filter.id];
      if (!value) return [];
      const rest = { ...state.filters };
      delete rest[filter.id];
      return [{ id: `f_${filter.id}`, text: filterTagText(filter, value, rows, t, i18n.language), remove: () => listState.setFilters(rest) }];
    }),
  ];

  return (
    <div className={cn('flex flex-col gap-3 border-b', compact ? 'pb-3 max-md:gap-2' : 'bg-card px-3 py-4 sm:px-5', oneRow && 'border-b-0 md:pb-5 md:flex-row md:flex-wrap md:items-center')} data-testid="list-toolbar">
      <div className={cn("flex flex-wrap items-center gap-2", compact && "max-md:[&>form]:basis-28", oneRow && "md:contents md:[&>form]:max-w-[18.75rem] md:[&_input]:h-10 md:[&_input]:min-h-10")}>
        {list.search ? (
          <SearchBox label={list.search.label} placeholder={list.search.placeholder} value={state.q} onCommit={(q) => listState.setQ(q, { typing: true })} />
        ) : null}

        <div className={cn("flex w-full items-center gap-2 md:ml-auto md:w-auto", compact && "max-md:w-auto max-md:gap-2 max-md:[&>button]:px-2", oneRow && "md:order-2")}>
          {list.filters && list.filters.length > 0 ? (
            <Button
              ref={filtersButton}
              type="button"
              variant={nFilters > 0 ? 'soft' : 'outline'}
              size="sm"
              aria-haspopup="dialog"
              data-testid="list-filters-button"
              className={oneRow ? cn(ROUND_CONTROL, nFilters > 0 && 'bg-primary-soft') : undefined}
              onClick={(event) => open('filters', event.currentTarget)}
            >
              {oneRow ? <Funnel className="size-3.5" aria-hidden="true" /> : <SlidersHorizontal className="size-4" aria-hidden="true" />}
              <span className={bookings ? 'max-md:sr-only' : undefined}>{nFilters > 0 ? t('listView.filters.buttonCount', { count: nFilters }) : t('listView.filters.button')}</span>
              {bookings && nFilters > 0 && <span aria-hidden="true" className="md:hidden">{nFilters}</span>}
            </Button>
          ) : null}

          {presets.length > 0 || savedViews.enabled ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button ref={viewsButton} type="button" variant="outline" size="sm" aria-label={t('listView.views.button')} data-testid="list-views-button" className={cn('pointer-coarse:min-w-11', oneRow && ROUND_CONTROL)}>
                  <Bookmark className="size-4" aria-hidden="true" />
                  <span className="max-w-48 truncate max-md:sr-only">{presetNow?.label ?? savedNow?.name ?? t('listView.views.button')}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                <DropdownMenuRadioGroup
                  value={viewNow}
                  onValueChange={(value) => {
                    const [kind, ...rest] = value.split(':');
                    const id = rest.join(':');
                    if (kind === 'preset') {
                      const preset = presets.find((view) => view.id === id);
                      if (preset) listState.applyPreset(preset.state);
                    } else {
                      const saved = savedViews.views.find((view) => view.id === id);
                      if (saved) listState.applyQuery(saved.query);
                    }
                  }}
                >
                  {presets.length > 0 ? <DropdownMenuLabel className={MENU_LABEL}>{t('listView.views.presets')}</DropdownMenuLabel> : null}
                  {presets.map((view) => (
                    <DropdownMenuRadioItem key={view.id} value={`preset:${view.id}`} className="pointer-coarse:min-h-11">
                      {view.label}
                    </DropdownMenuRadioItem>
                  ))}
                  {savedViews.views.length > 0 ? <DropdownMenuLabel className={MENU_LABEL}>{t('listView.views.mine')}</DropdownMenuLabel> : null}
                  {savedViews.views.map((view) => (
                    <DropdownMenuRadioItem key={view.id} value={`saved:${view.id}`} className="pointer-coarse:min-h-11">
                      {view.name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                {savedViews.enabled ? (
                  <>
                    {presets.length > 0 || savedViews.views.length > 0 ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11" onSelect={() => open('save-view', viewsButton.current)}>
                      {t('listView.views.saveItem')}
                    </DropdownMenuItem>
                    {savedViews.views.length > 0 ? (
                      <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11" onSelect={() => open('delete-views', viewsButton.current)}>
                        {t('listView.views.deleteItem')}
                      </DropdownMenuItem>
                    ) : null}
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          {canChooseColumns || sortable || exportLabel || hasBulk ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button ref={moreButton} type="button" variant="outline" size="icon" aria-label={t('listView.more.button')} data-testid="list-more-button" className={cn('shrink-0', oneRow && 'rounded-full bg-card md:h-10! md:w-10!')}>
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                {canChooseColumns ? (
                  <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11" onSelect={() => open('columns', moreButton.current)}>
                    <Columns3 className="size-4" aria-hidden="true" />
                    {t('listView.more.columns')}
                  </DropdownMenuItem>
                ) : null}
                {sortable ? (
                  <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11" onSelect={() => open('sort', moreButton.current)}>
                    <ArrowUpDown className="size-4" aria-hidden="true" />
                    {t('listView.more.sort')}
                  </DropdownMenuItem>
                ) : null}
                {exportLabel ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11" onSelect={onExport} data-testid="list-export">
                      <Download className="size-4" aria-hidden="true" />
                      {exportLabel}
                    </DropdownMenuItem>
                  </>
                ) : null}
                {hasBulk ? (
                  <DropdownMenuItem className="gap-2 pointer-coarse:min-h-11 md:hidden" onSelect={onToggleSelectMode} data-testid="list-select-mode">
                    <ListChecks className="size-4" aria-hidden="true" />
                    {selectMode ? t('listView.select.done') : t('listView.select.start')}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          {list.board ? (
            <Segmented
              label={t('listView.layout.label')}
              value={state.layout}
              onValueChange={listState.setLayout}
              className="relative ml-auto md:ml-0"
              testId="list-layout"
              options={[
                { value: 'list', label: <span className="max-md:sr-only">{t('listView.layout.list')}</span>, icon: LayoutList, testId: 'list-layout-list' },
                { value: 'board', label: <span className="max-md:sr-only">{t('listView.layout.board')}</span>, icon: Columns3, testId: 'list-layout-board' },
              ]}
            />
          ) : null}
        </div>
      </div>

      {chips.length > 0 ? (
        <div ref={invoiceStatus || oneRow ? statusBar : undefined} role="group" aria-label={t(invoiceStatus ? 'admin.billing.sdiStatus' : 'listView.chips.label')} className={cn('flex flex-wrap gap-1.5 py-0.5', oneRow && 'relative gap-2 md:order-1 max-md:-mx-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4 max-md:[scrollbar-width:none]', invoiceStatus && 'max-md:flex-nowrap max-md:overflow-x-auto max-md:p-1', bookings && 'gap-3 max-md:grid max-md:grid-cols-2 min-[390px]:max-md:grid-cols-[1fr_1.25fr_1fr]')} data-testid="list-chips">
          {chips.map((chip) => {
            const active = state.chip === chip.id;
            const alarm = chip.urgent === true;
            const count = mode === 'server' ? chipCounts?.[chip.id] : chipCount(chip, chipRows);
            const always = chip.counted === 'always';
            const Icon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                title={chip.hint}
                data-testid={`list-chip-${chip.id}`}
                onClick={() => listState.setChip(chip.id)}
                className={cn(
                  'inline-flex min-h-9 min-w-0 max-w-full items-center justify-center gap-1.5 rounded-full border px-2.5 text-sm font-medium transition-colors pointer-coarse:min-h-11',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  compact && 'max-md:min-h-11 max-md:gap-1 max-md:px-1.5 max-md:text-[13px]',
                  bookings && 'max-md:px-1 md:px-3.5',
                  oneRow && 'px-3.5 font-semibold max-md:shrink-0 max-md:gap-1.5 max-md:px-3.5 md:min-h-10',
                  invoiceStatus && 'max-md:min-h-11 max-md:shrink-0',
                  active ? 'border-(--ink-700) bg-(--ink-700) text-white' : oneRow ? 'border-(--stone-400) bg-card text-foreground hover:bg-muted' : 'bg-background text-foreground/80 hover:bg-muted hover:text-foreground',
                )}
              >
                {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
                <span className={bookings ? 'break-normal' : 'wrap-anywhere'}>{chip.label}</span>
                {count !== undefined && (always || count > 0) ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold leading-none ring-1 ring-inset',
                        always && (!alarm || count === 0)
                          ? cn('min-w-0 bg-transparent px-0 tabular-nums ring-0', oneRow && 'text-[length:inherit]')
                          : alarm
                          ? 'bg-danger-soft text-danger-foreground ring-danger-border'
                          : active
                            ? 'bg-white/20 text-white ring-white/30'
                            : 'bg-muted text-foreground ring-border',
                      )}
                    >
                      {count > 99 && !always ? '99+' : count}
                    </span>
                    <span className="sr-only">{t(alarm && count > 0 ? 'listView.chips.needAttention' : 'listView.chips.count', { count })}</span>
                  </>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {selectMode ? (
        <div role="status" className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-sm md:hidden" data-testid="list-select-hint">
          <span>{t('listView.select.hint')}</span>
          <Button type="button" variant="ghost" size="sm" onClick={onToggleSelectMode}>
            {t('listView.select.done')}
          </Button>
        </div>
      ) : null}

      {tags.length > 0 ? (
        <div className={cn('flex flex-wrap items-center gap-1.5 text-sm', oneRow && 'md:order-3 md:w-full')} aria-label={t('listView.tags.label')} role="group" data-testid="list-tags">
          {tags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              aria-label={t('listView.tags.remove', { text: tag.text })}
              onClick={tag.remove}
              className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-sm bg-muted py-1 pl-3 pr-2 text-sm font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
            >
              <span className="min-w-0 break-words text-left">{tag.text}</span>
              <X className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
            </button>
          ))}
          <Button type="button" variant="link" size="sm" className="h-auto px-1" onClick={listState.clear} data-testid="list-clear">
            {t('listView.clear')}
          </Button>
        </div>
      ) : null}

      <ListFilterPanel
        list={list}
        rows={rows}
        state={state}
        mode={mode}
        open={panel === 'filters'}
        onOpenChange={(next) => !next && setPanel(null)}
        onApply={listState.setFilters}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      <ListColumnsDialog list={list} state={state} open={panel === 'columns'} onOpenChange={(next) => !next && setPanel(null)} onApply={listState.setColumns} onCloseAutoFocus={onCloseAutoFocus} />
      <ListSortDialog list={list} state={state} open={panel === 'sort'} onOpenChange={(next) => !next && setPanel(null)} onApply={listState.setSort} onCloseAutoFocus={onCloseAutoFocus} />
      <ListSaveViewDialog
        open={panel === 'save-view'}
        onOpenChange={(next) => !next && setPanel(null)}
        query={viewQuery(list, state)}
        onSave={savedViews.save}
        onSaved={(name) => toast.success(t('listView.views.saved', { name }))}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      <ListDeleteViewsDialog
        open={panel === 'delete-views'}
        onOpenChange={(next) => !next && setPanel(null)}
        views={savedViews.views}
        onDelete={(view, index) => {
          savedViews.remove(view.id);
          toastUndo(t('listView.views.deleted', { name: view.name }), { undo: () => savedViews.restore(view, index) });
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    </div>
  );
}
