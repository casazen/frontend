import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowUpDown, Bookmark, Check, Columns3, Download, LayoutList, ListChecks, MoreHorizontal, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FilterPill, FilterRow, FiltersItem, FiltersMenu, FiltersSection } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { toastUndo } from '@/lib/toast-undo';
import { chipCount } from './list-data';
import { activeFilterCount, isRefined, isSameView, presetToState, readListState, viewQuery } from './list-state';
import { ListColumnsDialog, ListDeleteViewsDialog, ListFilterForm, ListSaveViewDialog, ListSortDialog } from './list-panels';
import { ListFilterRow } from './list-filter-row';
import { ListSearchBox } from './list-search-box';
import { useReturnFocus } from './use-return-focus';
import type { ListDefinition, ListMode } from './list-types';
import type { UseListState } from './use-list-state';
import type { UseSavedViews } from './use-saved-views';

const VIEW_GROUP = 'pt-1 text-xs text-foreground/70';

type MenuName = 'filters' | 'views' | 'actions';
type PanelName = 'columns' | 'sort' | 'save-view' | 'delete-views';

export interface ListToolbarProps<Row> {
  list: ListDefinition<Row>;
  listState: UseListState;
  rows: readonly Row[];
  chipRows: readonly Row[];
  filterStart?: ReactNode;
  filterPills?: ReactNode;
  /** An action of the list that is not a filter, before «Filtri». */
  filterEnd?: ReactNode;
  chipCounts?: Readonly<Record<string, number | undefined>>;
  mode: ListMode;
  savedViews: UseSavedViews;
  exportLabel: string | null;
  onExport: () => void;
  hasBulk: boolean;
  selectMode: boolean;
  onToggleSelectMode: () => void;
}

export function ListToolbar<Row>(props: ListToolbarProps<Row>) {
  return props.list.singleRow ? <ListFilterRow {...props} /> : <SharedFilterRow {...props} />;
}

function SharedFilterRow<Row>({
  list,
  listState,
  rows,
  chipRows,
  filterStart,
  filterPills,
  filterEnd,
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
  const [panel, setPanel] = useState<MenuName | PanelName | null>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const viewsButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const openingAnother = useRef(false);

  const chips = list.chips ?? [];
  const apart = list.menusInRow === true;
  const hasFilters = Boolean(list.filters?.length);
  const presets = list.views ?? [];
  const sortable = list.columns.some((column) => column.sort);
  const canChooseColumns = list.columns.some((column) => !column.always);

  const presetNow = presets.find((view) => isSameView(list, presetToState(list, view.state), state));
  const savedNow = savedViews.views.find((view) => isSameView(list, readListState(list, new URLSearchParams(view.query)), state));
  const viewNow = presetNow ? `preset:${presetNow.id}` : savedNow ? `saved:${savedNow.id}` : '';

  const hasViews = presets.length > 0 || savedViews.enabled;
  const hasListActions = canChooseColumns || sortable || Boolean(exportLabel) || hasBulk;

  const openFrom = (button: RefObject<HTMLButtonElement | null>, name: PanelName) => {
    openingAnother.current = true;
    remember(button.current);
    setPanel(name);
  };
  const closeFilters = () => setPanel(null);
  const applyView = (apply: () => void) => {
    apply();
    closeFilters();
  };

  const toggleMenu = (name: MenuName, button: RefObject<HTMLButtonElement | null>, next: boolean) => {
    if (next) remember(button.current);
    setPanel(next ? name : null);
  };
  const onMenuClosed = (event: Event) => {
    if (openingAnother.current) {
      openingAnother.current = false;
      event.preventDefault();
      return;
    }
    onCloseAutoFocus(event);
  };

  const viewItems = (
    <>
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
      {savedViews.enabled ? <FiltersItem icon={Bookmark} onClick={() => openFrom(apart ? viewsButton : filtersButton, 'save-view')}>{t('listView.views.saveItem')}</FiltersItem> : null}
      {savedViews.enabled && savedViews.views.length > 0 ? <FiltersItem icon={Trash2} onClick={() => openFrom(apart ? viewsButton : filtersButton, 'delete-views')}>{t('listView.views.deleteItem')}</FiltersItem> : null}
    </>
  );
  const actionItems = (
    <>
      {canChooseColumns ? <FiltersItem icon={Columns3} onClick={() => openFrom(apart ? moreButton : filtersButton, 'columns')}>{t('listView.more.columns')}</FiltersItem> : null}
      {sortable ? <FiltersItem icon={ArrowUpDown} onClick={() => openFrom(apart ? moreButton : filtersButton, 'sort')}>{t('listView.more.sort')}</FiltersItem> : null}
      {exportLabel ? <FiltersItem icon={Download} onClick={() => applyView(onExport)} data-testid="list-export">{exportLabel}</FiltersItem> : null}
      {hasBulk ? (
        <FiltersItem icon={ListChecks} className="md:hidden" onClick={() => applyView(onToggleSelectMode)} data-testid="list-select-mode">
          {selectMode ? t('listView.select.done') : t('listView.select.start')}
        </FiltersItem>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-3 pb-4" data-testid="list-toolbar">
      <FilterRow
        label={t('listView.filters.title')}
        start={filterStart}
        searchClassName={apart ? 'max-md:basis-28' : undefined}
        search={list.search ? <ListSearchBox label={list.search.label} placeholder={list.search.placeholder} value={state.q} onCommit={(q) => listState.setQ(q, { typing: true })} /> : null}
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
            {filterEnd}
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
            {hasFilters || (!apart && (hasViews || hasListActions)) ? (
              <FiltersMenu
                ref={filtersButton}
                open={panel === 'filters'} onOpenChange={(next) => toggleMenu('filters', filtersButton, next)} onCloseAutoFocus={onMenuClosed}
                count={activeFilterCount(state)}
                triggerTestId="list-filters-button"
                panelTestId="list-filters-panel"
              >
                {hasFilters ? <ListFilterForm list={list} rows={rows} state={state} mode={mode} onApply={listState.setFilters} onClose={closeFilters} /> : null}
                {isRefined(list, hasFilters ? { ...state, filters: {} } : state) ? (
                  <Button type="button" variant="link" size="sm" className="mt-2 h-auto px-0" onClick={() => applyView(listState.clear)} data-testid="list-clear">
                    {t('listView.clear')}
                  </Button>
                ) : null}
                {hasViews && !apart ? <FiltersSection title={t('listView.views.button')}>{viewItems}</FiltersSection> : null}
                {hasListActions && !apart ? <FiltersSection title={t('listView.more.button')}>{actionItems}</FiltersSection> : null}
              </FiltersMenu>
            ) : null}
            {apart && hasViews ? (
              <FiltersMenu ref={viewsButton} open={panel === 'views'} onOpenChange={(next) => toggleMenu('views', viewsButton, next)} onCloseAutoFocus={onMenuClosed} menu={{ title: t('listView.views.button'), icon: Bookmark, label: presetNow?.label ?? savedNow?.name ?? t('listView.views.button') }} triggerTestId="list-views-button">
                <div className="flex flex-col">{viewItems}</div>
              </FiltersMenu>
            ) : null}
            {apart && hasListActions ? (
              <FiltersMenu ref={moreButton} open={panel === 'actions'} onOpenChange={(next) => toggleMenu('actions', moreButton, next)} onCloseAutoFocus={onMenuClosed} menu={{ title: t('listView.more.button'), icon: MoreHorizontal }} triggerTestId="list-more-button">
                <div className="flex flex-col">{actionItems}</div>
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
