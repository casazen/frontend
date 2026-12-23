import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpDown, Bookmark, Check, Columns3, Download, LayoutList, ListChecks, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FilterPill, FilterRow, FilterSearchInput, FiltersItem, FiltersMenu, FiltersSection } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { toastUndo } from '@/lib/toast-undo';
import { chipCount } from './list-data';
import { activeFilterCount, isRefined, isSameView, presetToState, readListState, viewQuery } from './list-state';
import { ListColumnsDialog, ListDeleteViewsDialog, ListFilterForm, ListSaveViewDialog, ListSortDialog } from './list-panels';
import { useReturnFocus } from './use-return-focus';
import type { ListDefinition, ListMode } from './list-types';
import type { UseListState } from './use-list-state';
import type { UseSavedViews } from './use-saved-views';

export const SEARCH_DEBOUNCE_MS = 350;
const VIEW_GROUP = 'pt-1 text-xs text-foreground/70';

interface SearchBoxProps {
  label: string;
  placeholder: string;
  value: string;
  onCommit: (q: string) => void;
}

function SearchBox({ label, placeholder, value, onCommit }: SearchBoxProps) {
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
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (draft !== sent) {
          setSent(draft);
          onCommit(draft);
        }
      }}
    >
      <FilterSearchInput label={label} name="q" value={draft} placeholder={placeholder} onChange={(event) => setDraft(event.target.value)} />
    </form>
  );
}

type PanelName = 'filters' | 'columns' | 'sort' | 'save-view' | 'delete-views';

export interface ListToolbarProps<Row> {
  list: ListDefinition<Row>;
  listState: UseListState;
  rows: readonly Row[];
  chipRows: readonly Row[];
  filterStart?: ReactNode;
  filterPills?: ReactNode;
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
  filterStart,
  filterPills,
  chipCounts,
  mode,
  savedViews,
  exportLabel,
  onExport,
  hasBulk,
  selectMode,
  onToggleSelectMode,
}: ListToolbarProps<Row>) {
  const { t } = useTranslation();
  const { state } = listState;
  const [panel, setPanel] = useState<PanelName | null>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const openingAnother = useRef(false);

  const chips = list.chips ?? [];
  const hasFilters = Boolean(list.filters?.length);
  const presets = list.views ?? [];
  const sortable = list.columns.some((column) => column.sort);
  const canChooseColumns = list.columns.some((column) => !column.always);

  const presetNow = presets.find((view) => isSameView(list, presetToState(list, view.state), state));
  const savedNow = savedViews.views.find((view) => isSameView(list, readListState(list, new URLSearchParams(view.query)), state));
  const viewNow = presetNow ? `preset:${presetNow.id}` : savedNow ? `saved:${savedNow.id}` : '';

  const hasViews = presets.length > 0 || savedViews.enabled;
  const hasListActions = canChooseColumns || sortable || Boolean(exportLabel) || hasBulk;

  const openFromFilters = (name: Exclude<PanelName, 'filters'>) => {
    openingAnother.current = true;
    remember(filtersButton.current);
    setPanel(name);
  };
  const closeFilters = () => setPanel(null);
  const applyView = (apply: () => void) => {
    apply();
    closeFilters();
  };

  return (
    <div className="flex flex-col gap-3 pb-4" data-testid="list-toolbar">
      <FilterRow
        label={t('listView.filters.title')}
        start={filterStart}
        search={list.search ? <SearchBox label={list.search.label} placeholder={list.search.placeholder} value={state.q} onCommit={(q) => listState.setQ(q, { typing: true })} /> : null}
        pillsLabel={t('listView.chips.label')}
        pillsTestId="list-chips"
        pills={
          filterPills ? filterPills : chips.length > 0
            ? chips.map((chip) => {
                const count = mode === 'server' ? chipCounts?.[chip.id] : chipCount(chip, chipRows);
                return (
                  <FilterPill
                    key={chip.id}
                    icon={chip.icon}
                    aria-pressed={state.chip === chip.id}
                    title={chip.hint}
                    count={count}
                    countLabel={count === undefined ? undefined : t(chip.urgent && count > 0 ? 'listView.chips.needAttention' : 'listView.chips.count', { count })}
                    data-testid={`list-chip-${chip.id}`}
                    onClick={() => listState.setChip(chip.id)}
                  >
                    {chip.label}
                  </FilterPill>
                );
              })
            : null
        }
        end={
          <>
            {list.board ? (
              <Segmented
                label={t('listView.layout.label')}
                value={state.layout}
                onValueChange={listState.setLayout}
                testId="list-layout"
                options={[
                  { value: 'list', label: <span className="sr-only">{t('listView.layout.list')}</span>, icon: LayoutList, testId: 'list-layout-list' },
                  { value: 'board', label: <span className="sr-only">{t('listView.layout.board')}</span>, icon: Columns3, testId: 'list-layout-board' },
                ]}
              />
            ) : null}
            {hasFilters || hasViews || hasListActions ? (
              <FiltersMenu
                ref={filtersButton}
                open={panel === 'filters'}
                onOpenChange={(next) => {
                  if (next) remember(filtersButton.current);
                  setPanel(next ? 'filters' : null);
                }}
                count={activeFilterCount(state)}
                triggerTestId="list-filters-button"
                panelTestId="list-filters-panel"
                onCloseAutoFocus={(event) => {
                  if (openingAnother.current) {
                    openingAnother.current = false;
                    event.preventDefault();
                    return;
                  }
                  onCloseAutoFocus(event);
                }}
              >
                {hasFilters ? <ListFilterForm list={list} rows={rows} state={state} mode={mode} onApply={listState.setFilters} onClose={closeFilters} /> : null}
                {isRefined(list, hasFilters ? { ...state, filters: {} } : state) ? (
                  <Button type="button" variant="link" size="sm" className="mt-2 h-auto px-0" onClick={() => applyView(listState.clear)} data-testid="list-clear">
                    {t('listView.clear')}
                  </Button>
                ) : null}
                {hasViews ? (
                  <FiltersSection title={t('listView.views.button')}>
                    {presets.length > 0 ? <p className={VIEW_GROUP}>{t('listView.views.presets')}</p> : null}
                    {presets.map((view) => (
                      <FiltersItem key={view.id} icon={presetNow?.id === view.id ? Check : undefined} aria-pressed={presetNow?.id === view.id} onClick={() => applyView(() => listState.applyPreset(view.state))}>
                        {view.label}
                      </FiltersItem>
                    ))}
                    {savedViews.views.length > 0 ? <p className={VIEW_GROUP}>{t('listView.views.mine')}</p> : null}
                    {savedViews.views.map((view) => (
                      <FiltersItem key={view.id} icon={viewNow === `saved:${view.id}` ? Check : undefined} aria-pressed={viewNow === `saved:${view.id}`} onClick={() => applyView(() => listState.applyQuery(view.query))}>
                        {view.name}
                      </FiltersItem>
                    ))}
                    {savedViews.enabled ? <FiltersItem icon={Bookmark} onClick={() => openFromFilters('save-view')}>{t('listView.views.saveItem')}</FiltersItem> : null}
                    {savedViews.enabled && savedViews.views.length > 0 ? <FiltersItem icon={Trash2} onClick={() => openFromFilters('delete-views')}>{t('listView.views.deleteItem')}</FiltersItem> : null}
                  </FiltersSection>
                ) : null}
                {hasListActions ? (
                  <FiltersSection title={t('listView.more.button')}>
                    {canChooseColumns ? <FiltersItem icon={Columns3} onClick={() => openFromFilters('columns')}>{t('listView.more.columns')}</FiltersItem> : null}
                    {sortable ? <FiltersItem icon={ArrowUpDown} onClick={() => openFromFilters('sort')}>{t('listView.more.sort')}</FiltersItem> : null}
                    {exportLabel ? <FiltersItem icon={Download} onClick={() => applyView(onExport)} data-testid="list-export">{exportLabel}</FiltersItem> : null}
                    {hasBulk ? (
                      <FiltersItem icon={ListChecks} className="md:hidden" onClick={() => applyView(onToggleSelectMode)} data-testid="list-select-mode">
                        {selectMode ? t('listView.select.done') : t('listView.select.start')}
                      </FiltersItem>
                    ) : null}
                  </FiltersSection>
                ) : null}
              </FiltersMenu>
            ) : null}
          </>
        }
      />

      {selectMode ? (
        <div role="status" className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-sm md:hidden" data-testid="list-select-hint">
          <span>{t('listView.select.hint')}</span>
          <Button type="button" variant="ghost" size="sm" onClick={onToggleSelectMode}>
            {t('listView.select.done')}
          </Button>
        </div>
      ) : null}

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
