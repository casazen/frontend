import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { toastUndo } from '@/lib/toast-undo';
import { FilterBar, FilterBarItem } from './filter-bar';
import { chipCount } from './list-data';
import { ListColumnsDialog, ListDeleteViewsDialog, ListFilterForm, ListSaveViewDialog, ListSortDialog, ListViewsDialog } from './list-panels';
import { ListSearchBox } from './list-search-box';
import { activeFilterCount, isSameView, presetToState, readListState, viewQuery } from './list-state';
import type { ListToolbarProps } from './list-toolbar';
import { useReturnFocus } from './use-return-focus';

type PanelName = 'filters' | 'views' | 'columns' | 'sort' | 'save-view' | 'delete-views';

/** The toolbar of a list with `singleRow`: the filters, the views, the columns, the order and the export are all in «Filtri». */
export function ListFilterRow<Row>({ list, listState, rows, chipRows, chipCounts, mode, savedViews, filterEnd, exportLabel, onExport }: ListToolbarProps<Row>) {
  const { t } = useTranslation();
  const { state } = listState;
  const [panel, setPanel] = useState<PanelName | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();

  const presets = list.views ?? [];
  const hasViews = presets.length > 0 || savedViews.enabled;
  const canChooseColumns = list.columns.some((column) => !column.always);
  const sortable = list.columns.some((column) => column.sort);
  const presetNow = presets.find((view) => isSameView(list, presetToState(list, view.state), state));
  const savedNow = savedViews.views.find((view) => isSameView(list, readListState(list, new URLSearchParams(view.query)), state));

  const hiddenChip = list.chips?.find((chip) => chip.hidden);

  const open = (name: PanelName) => {
    remember(button.current);
    setPanel(name);
  };
  const dialog = (name: PanelName) => ({
    open: panel === name,
    onOpenChange: (next: boolean) => { if (!next) setPanel((current) => (current === name ? null : current)); },
    onCloseAutoFocus,
  });

  const items = hasViews || canChooseColumns || sortable || exportLabel ? (
    <div className="-mx-4 border-t px-4 pt-1 max-md:mx-0 max-md:px-0">
      {hasViews ? <FilterBarItem label={t('listView.views.button')} value={presetNow?.label ?? savedNow?.name} onSelect={() => open('views')} testId="list-views-button" /> : null}
      {canChooseColumns ? <FilterBarItem label={t('listView.layout.board')} onSelect={() => open('columns')} testId="list-columns-button" /> : null}
      {sortable ? <FilterBarItem label={t('listView.more.order')} value={list.columns.find((column) => column.id === state.sort?.id)?.label} onSelect={() => open('sort')} testId="list-sort-button" /> : null}
      {exportLabel ? <FilterBarItem label={exportLabel} onSelect={() => { setPanel(null); onExport(); }} testId="list-export" /> : null}
    </div>
  ) : null;

  return (
    <>
      <FilterBar
        search={list.search ? (
          <ListSearchBox label={list.search.label} placeholder={list.search.placeholder} value={state.q} onCommit={(q) => listState.setQ(q, { typing: true })}
            className="min-w-0 flex-1 basis-60 md:max-w-70 md:basis-70 md:shrink-0 md:grow-0" />
        ) : undefined}
        chips={(list.chips ?? []).filter((chip) => !chip.hidden).map((chip) => {
          const count = mode === 'server' ? chipCounts?.[chip.id] : chipCount(chip, chipRows);
          const active = state.chip === chip.id;
          return { id: chip.id, label: chip.label, icon: chip.icon, hint: chip.hint, count, active, onSelect: () => listState.setChip(active && hiddenChip ? hiddenChip.id : chip.id) };
        })}
        note={list.filterNote}
        end={filterEnd}
        filterCount={activeFilterCount(state)}
        open={panel === 'filters'}
        onOpenChange={(next) => (next ? open('filters') : setPanel((current) => (current === 'filters' ? null : current)))}
        buttonRef={button}
        panel={list.filters?.length || items ? (
          <ListFilterForm list={list} rows={rows} state={state} mode={mode} onApply={listState.setFilters} onClose={() => setPanel(null)} extra={items} />
        ) : undefined}
      />
      <ListColumnsDialog list={list} state={state} onApply={listState.setColumns} {...dialog('columns')} />
      <ListSortDialog list={list} state={state} onApply={listState.setSort} {...dialog('sort')} />
      <ListViewsDialog
        presets={presets.map((view) => ({ id: view.id, name: view.label, current: view === presetNow, onSelect: () => listState.applyPreset(view.state) }))}
        saved={savedViews.views.map((view) => ({ id: view.id, name: view.name, current: view === savedNow, onSelect: () => listState.applyQuery(view.query) }))}
        onSave={savedViews.enabled ? () => setPanel('save-view') : undefined}
        onDelete={() => setPanel('delete-views')}
        {...dialog('views')}
      />
      <ListSaveViewDialog query={viewQuery(list, state)} onSave={savedViews.save} onSaved={(name) => toast.success(t('listView.views.saved', { name }))} {...dialog('save-view')} />
      <ListDeleteViewsDialog
        views={savedViews.views}
        onDelete={(view, index) => {
          savedViews.remove(view.id);
          toastUndo(t('listView.views.deleted', { name: view.name }), { undo: () => savedViews.restore(view, index) });
        }}
        {...dialog('delete-views')}
      />
    </>
  );
}
