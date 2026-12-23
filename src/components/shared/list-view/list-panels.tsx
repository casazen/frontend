import { useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { filterListRows, resolveOptions, visibleColumns } from './list-data';
import { formatDateRange, parseDateRange, parseMultiValue, type ListState } from './list-state';
import type { ListDefinition, ListFilter, ListMode, ListSort } from './list-types';
import { SAVED_VIEWS_LIMIT, SAVED_VIEW_NAME_MAX, type SavedView } from './saved-views';
import type { UseSavedViews } from './use-saved-views';

interface ListPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
  testId?: string;
  wide?: boolean;
  /** Where the panel is, above the title («Utenti · gestisci ruoli»): with it the panel wears the look of the staff boards. */
  eyebrow?: string;
  status?: ReactNode;
  /** The row before and the row after, also with K and J; leave both out when the panel is not opened from a list. */
  onPrevious?: () => void;
  onNext?: () => void;
  nav?: boolean;
}

const TYPING = 'input, textarea, select, [contenteditable="true"]';

export function ListPanel({ open, onOpenChange, title, description, children, footer, onCloseAutoFocus, testId, wide = false, eyebrow, status, onPrevious, onNext, nav = false }: ListPanelProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const onKeyDown = !nav ? undefined : (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || (event.target instanceof Element && event.target.closest(TYPING))) return;
    // A dialog opened from the panel is its child in React, not in the page: its keys are not for the panel.
    if (!(event.target instanceof Node && event.currentTarget.contains(event.target))) return;
    const go = event.key.toLowerCase() === 'k' ? onPrevious : event.key.toLowerCase() === 'j' ? onNext : undefined;
    if (!go) return;
    event.preventDefault();
    go();
  };
  const arrows = nav ? (
    <>
      <Button type="button" variant="outline" size="icon" className="size-9 pointer-coarse:size-11" disabled={!onPrevious} onClick={onPrevious} aria-label={t('listView.detail.previous')}><ChevronUp className="size-4" aria-hidden="true" /></Button>
      <Button type="button" variant="outline" size="icon" className="size-9 pointer-coarse:size-11" disabled={!onNext} onClick={onNext} aria-label={t('listView.detail.next')}><ChevronDown className="size-4" aria-hidden="true" /></Button>
    </>
  ) : null;

  if (isPhone) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-testid={testId} onCloseAutoFocus={onCloseAutoFocus} onKeyDown={onKeyDown}>
          <DialogHeader>
            {eyebrow ? <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{eyebrow}</p> : null}
            <DialogTitle>{title}</DialogTitle>
            {status ? <div className="flex flex-wrap gap-2">{status}</div> : null}
            <DialogDescription className="[overflow-wrap:anywhere]">{description}</DialogDescription>
          </DialogHeader>
          <div className="min-w-0">{children}</div>
          {footer ? <DialogFooter className="gap-2 sm:space-x-0">{footer}</DialogFooter> : null}
        </DialogContent>
      </Dialog>
    );
  }
  if (eyebrow) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" data-testid={testId} onCloseAutoFocus={onCloseAutoFocus} onKeyDown={onKeyDown} className="w-full max-w-155 gap-0 bg-card [&>button:last-child]:right-5.5 [&>button:last-child]:top-4.5 [&>button:last-child]:flex [&>button:last-child]:size-9 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-md [&>button:last-child]:border [&>button:last-child]:border-input [&>button:last-child]:opacity-100 pointer-coarse:[&>button:last-child]:size-11">
          <SheetHeader className="border-b px-5.5 py-4.5">
            <div className="flex min-h-9 items-center gap-2 pr-11 pointer-coarse:pr-13">
              <p className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{eyebrow}</p>
              {arrows}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="text-xl [overflow-wrap:anywhere]">{title}</SheetTitle>
              {status}
            </div>
            <SheetDescription className="[overflow-wrap:anywhere]">{description}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-5.5 py-4.5">{children}</div>
          {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-surface-2 px-5.5 py-3.5">{footer}</div> : null}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" data-testid={testId} onCloseAutoFocus={onCloseAutoFocus} className={cn('w-full', wide ? 'max-w-xl' : 'max-w-md')}>
        <SheetHeader className="pr-12">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4">{footer}</div> : null}
      </SheetContent>
    </Sheet>
  );
}

interface FilterFieldProps<Row> {
  filter: ListFilter<Row>;
  rows: readonly Row[];
  value: string;
  onChange: (value: string) => void;
}

const CHOICE =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border bg-background px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring';

function FilterField<Row>({ filter, rows, value, onChange }: FilterFieldProps<Row>) {
  const { t } = useTranslation();
  const baseId = useId();

  if (filter.type === 'select') {
    const options = resolveOptions(filter.options, rows);
    return (
      <Field label={filter.label} id={`${baseId}-${filter.id}`}>
        <Select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{filter.allLabel ?? t('listView.filters.all')}</option>
          {value && !options.some((option) => option.value === value) ? <option value={value}>{value}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
    );
  }

  if (filter.type === 'multi') {
    const picked = parseMultiValue(value);
    const toggle = (optionValue: string) => {
      const next = picked.includes(optionValue) ? picked.filter((id) => id !== optionValue) : [...picked, optionValue];
      onChange(next.join(','));
    };
    return (
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-medium">{filter.label}</legend>
        <div className="flex flex-wrap gap-2">
          {resolveOptions(filter.options, rows).map((option) => {
            const Icon = option.icon;
            return (
              <label key={option.value} className={CHOICE}>
                <input type="checkbox" className="size-4 accent-primary" checked={picked.includes(option.value)} onChange={() => toggle(option.value)} />
                {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const range = parseDateRange(value);
  const misordered = Boolean(range.from && range.to && range.from > range.to);
  const set = (part: 'from' | 'to', next: string) => {
    const updated = { ...range, [part]: next || undefined };
    onChange(updated.from || updated.to ? formatDateRange(updated) : '');
  };
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{filter.label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${baseId}-from`} className="text-foreground/70">
            {t('listView.filters.from')}
          </Label>
          <Input id={`${baseId}-from`} type="date" value={range.from ?? ''} aria-invalid={misordered || undefined} onChange={(event) => set('from', event.target.value)} />
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${baseId}-to`} className="text-foreground/70">
            {t('listView.filters.to')}
          </Label>
          <Input id={`${baseId}-to`} type="date" value={range.to ?? ''} aria-invalid={misordered || undefined} onChange={(event) => set('to', event.target.value)} />
        </div>
      </div>
      {misordered ? (
        <p role="alert" className="text-sm text-[color:var(--color-danger-foreground,#b4232a)]">
          {t('listView.filters.dateOrder')}
        </p>
      ) : null}
    </fieldset>
  );
}

interface ListFilterPanelProps<Row> {
  list: ListDefinition<Row>;
  rows: readonly Row[];
  state: ListState;
  mode: ListMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (filters: Record<string, string>) => void;
  onCloseAutoFocus?: (event: Event) => void;
  /** What a list with one row of controls keeps here instead of in the toolbar: order, columns, saved views. */
  extra?: ReactNode;
}

export function ListFilterForm<Row>({ list, rows, state, mode, onApply, onClose, extra }: Pick<ListFilterPanelProps<Row>, 'list' | 'rows' | 'state' | 'mode' | 'onApply'> & { onClose: () => void; extra?: ReactNode }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Record<string, string>>({ ...state.filters });

  const clean = Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== ''));
  const invalid = (list.filters ?? []).some((filter) => {
    if (filter.type !== 'date') return false;
    const { from, to } = parseDateRange(clean[filter.id] ?? '');
    return Boolean(from && to && from > to);
  });
  const count = mode === 'client' ? filterListRows(list, rows, state, { filters: clean }).length : null;

  const apply = (filters: Record<string, string>) => {
    onApply(filters);
    onClose();
  };

  return (
    <form
      className={extra === undefined ? 'space-y-5' : 'space-y-3'}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!invalid) apply(clean);
      }}
    >
      {(list.filters ?? []).map((filter) => (
        <FilterField key={filter.id} filter={filter} rows={rows} value={draft[filter.id] ?? ''} onChange={(value) => setDraft((current) => ({ ...current, [filter.id]: value }))} />
      ))}
      {extra}
      <div className={extra === undefined ? 'flex flex-wrap items-center justify-end gap-2 border-t pt-4' : 'grid grid-cols-2 gap-2 [&>button]:whitespace-normal'}>
        <Button type="button" variant={extra === undefined ? 'ghost' : 'outline'} onClick={() => apply({})}>
          {t('listView.filters.clear')}
        </Button>
        <Button type="submit" variant={extra === undefined ? 'default' : 'ink'} disabled={invalid} data-testid="list-filters-apply">
          {count === null ? t('listView.filters.show') : t('listView.filters.showCount', { count })}
        </Button>
      </div>
    </form>
  );
}

export function ListFilterPanel<Row>({ list, rows, state, mode, open, onOpenChange, onApply, onCloseAutoFocus, extra }: ListFilterPanelProps<Row>) {
  const { t } = useTranslation();
  return (
    <ListPanel
      open={open}
      onOpenChange={onOpenChange}
      title={t('listView.filters.title')}
      description={t('listView.filters.description')}
      onCloseAutoFocus={onCloseAutoFocus}
      testId="list-filters-panel"
    >
      {open ? <ListFilterForm list={list} rows={rows} state={state} mode={mode} onApply={onApply} onClose={() => onOpenChange(false)} /> : null}
      {open ? extra : null}
    </ListPanel>
  );
}

interface ColumnsDialogProps<Row> {
  list: ListDefinition<Row>;
  state: ListState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (columns: readonly string[] | null) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

function ColumnsForm<Row>({ list, state, onApply, onClose }: Pick<ColumnsDialogProps<Row>, 'list' | 'state' | 'onApply'> & { onClose: () => void }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>(() => visibleColumns(list, state.columns).map((column) => column.id));
  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));

  return (
    <form
      className="space-y-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onApply(picked);
        onClose();
      }}
    >
      <fieldset className="space-y-1">
        <legend className="sr-only">{t('listView.columns.title')}</legend>
        {list.columns.map((column) => (
          <label key={column.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-muted">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={column.always || picked.includes(column.id)}
              disabled={column.always}
              onChange={() => toggle(column.id)}
            />
            <span className="min-w-0 flex-1 break-words">{column.label}</span>
            {column.always ? <span className="text-xs text-foreground/70">{t('listView.columns.always')}</span> : null}
          </label>
        ))}
      </fieldset>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            onApply(null);
            onClose();
          }}
        >
          {t('listView.columns.reset')}
        </Button>
        <Button type="submit">{t('listView.columns.apply')}</Button>
      </DialogFooter>
    </form>
  );
}

export function ListColumnsDialog<Row>({ list, state, open, onOpenChange, onApply, onCloseAutoFocus }: ColumnsDialogProps<Row>) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus} data-testid="list-columns-dialog">
        <DialogHeader>
          <DialogTitle>{t('listView.columns.title')}</DialogTitle>
          <DialogDescription>{t('listView.columns.description')}</DialogDescription>
        </DialogHeader>
        <ColumnsForm list={list} state={state} onApply={onApply} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

const DIRECTIONS = ['asc', 'desc'] as const;

interface SortDialogProps<Row> {
  list: ListDefinition<Row>;
  state: ListState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (sort: ListSort) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

function SortForm<Row>({ list, state, onApply, onClose }: Pick<SortDialogProps<Row>, 'list' | 'state' | 'onApply'> & { onClose: () => void }) {
  const { t } = useTranslation();
  const sortable = list.columns.filter((column) => column.sort);
  const [id, setId] = useState(state.sort?.id ?? sortable[0]?.id ?? '');
  const [direction, setDirection] = useState<ListSort['direction']>(state.sort?.direction ?? 'asc');

  return (
    <form
      className="space-y-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (id) onApply({ id, direction });
        onClose();
      }}
    >
      <fieldset className="space-y-1">
        <legend className="mb-1 text-sm font-medium">{t('listView.sort.by')}</legend>
        {sortable.map((column) => (
          <label key={column.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-muted">
            <input type="radio" name="list-sort-column" className="size-4 accent-primary" checked={id === column.id} onChange={() => setId(column.id)} />
            <span className="min-w-0 break-words">{column.label}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="space-y-1">
        <legend className="mb-1 text-sm font-medium">{t('listView.sort.direction')}</legend>
        {DIRECTIONS.map((value) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-muted">
            <input type="radio" name="list-sort-direction" className="size-4 accent-primary" checked={direction === value} onChange={() => setDirection(value)} />
            <span className="min-w-0 break-words">{t(value === 'asc' ? 'listView.sort.ascending' : 'listView.sort.descending')}</span>
          </label>
        ))}
      </fieldset>
      <DialogFooter>
        <Button type="submit">{t('listView.sort.apply')}</Button>
      </DialogFooter>
    </form>
  );
}

export function ListSortDialog<Row>({ list, state, open, onOpenChange, onApply, onCloseAutoFocus }: SortDialogProps<Row>) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus} data-testid="list-sort-dialog">
        <DialogHeader>
          <DialogTitle>{t('listView.sort.title')}</DialogTitle>
          <DialogDescription>{t('listView.sort.description')}</DialogDescription>
        </DialogHeader>
        <SortForm list={list} state={state} onApply={onApply} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface ViewChoice {
  id: string;
  name: string;
  current: boolean;
  onSelect: () => void;
}

interface ListViewsDialogProps {
  presets: readonly ViewChoice[];
  saved: readonly ViewChoice[];
  onSave?: () => void;
  onDelete: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/** The views when they are opened from «Filtri»: the same choices as the menu «Viste» of the full toolbar. */
export function ListViewsDialog({ presets, saved, onSave, onDelete, open, onOpenChange, onCloseAutoFocus }: ListViewsDialogProps) {
  const { t } = useTranslation();
  const groups = [
    { id: 'presets', label: t('listView.views.presets'), views: presets },
    { id: 'mine', label: t('listView.views.mine'), views: saved },
  ].filter((group) => group.views.length > 0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus} data-testid="list-views-dialog">
        <DialogHeader>
          <DialogTitle>{t('listView.views.button')}</DialogTitle>
          <DialogDescription>{groups.length > 0 ? t('listView.views.chooseDescription') : t('listView.views.none')}</DialogDescription>
        </DialogHeader>
        {groups.map((group) => (
          <section key={group.id} aria-label={group.label}>
            <p className="px-2 text-sm font-medium text-foreground/70">{group.label}</p>
            <ul>
              {group.views.map((view) => (
                <li key={view.id}>
                  <button type="button" aria-current={view.current || undefined} className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-start text-sm hover:bg-muted aria-[current]:font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => { view.onSelect(); onOpenChange(false); }}>
                    <span className="min-w-0 flex-1 break-words">{view.name}</span>
                    {view.current ? <Check className="size-4 text-primary-text" aria-hidden="true" /> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {onSave ? (
          <DialogFooter className="gap-2 sm:space-x-0">
            {saved.length > 0 ? <Button type="button" variant="outline" onClick={onDelete}>{t('listView.views.deleteItem')}</Button> : null}
            <Button type="button" onClick={onSave}>{t('listView.views.saveItem')}</Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface SaveViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onSave: UseSavedViews['save'];
  onSaved: (name: string) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

const SAVE_ERROR_KEY = {
  empty: 'listView.views.errorEmpty',
  limit: 'listView.views.errorLimit',
  'too-long': 'listView.views.errorTooLong',
  storage: 'listView.views.errorStorage',
} as const;

function SaveViewForm({ query, onSave, onSaved, onClose }: Pick<SaveViewDialogProps, 'query' | 'onSave' | 'onSaved'> & { onClose: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [reason, setReason] = useState<keyof typeof SAVE_ERROR_KEY | null>(null);

  return (
    <form
      className="space-y-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        const result = onSave(name, query);
        if (result.ok) {
          onSaved(name.trim());
          onClose();
        } else {
          setReason(result.reason);
        }
      }}
    >
      <Field
        label={t('listView.views.nameLabel')}
        hint={t('listView.views.nameHint')}
        error={reason ? t(SAVE_ERROR_KEY[reason], { max: SAVED_VIEWS_LIMIT }) : undefined}
      >
        <Input
          value={name}
          maxLength={SAVED_VIEW_NAME_MAX}
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
            setReason(null);
          }}
        />
      </Field>
      <DialogFooter>
        <Button type="submit">{t('listView.views.save')}</Button>
      </DialogFooter>
    </form>
  );
}

export function ListSaveViewDialog({ open, onOpenChange, query, onSave, onSaved, onCloseAutoFocus }: SaveViewDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus} data-testid="list-save-view-dialog">
        <DialogHeader>
          <DialogTitle>{t('listView.views.saveTitle')}</DialogTitle>
          <DialogDescription>{t('listView.views.saveDescription')}</DialogDescription>
        </DialogHeader>
        <SaveViewForm query={query} onSave={onSave} onSaved={onSaved} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface DeleteViewsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  views: readonly SavedView[];
  onDelete: (view: SavedView, index: number) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function ListDeleteViewsDialog({ open, onOpenChange, views, onDelete, onCloseAutoFocus }: DeleteViewsDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" onCloseAutoFocus={onCloseAutoFocus} data-testid="list-delete-views-dialog">
        <DialogHeader>
          <DialogTitle>{t('listView.views.deleteTitle')}</DialogTitle>
          <DialogDescription>{t('listView.views.deleteDescription')}</DialogDescription>
        </DialogHeader>
        {views.length === 0 ? (
          <p className="text-sm text-foreground/70">{t('listView.views.none')}</p>
        ) : (
          <ul role="list" className="divide-y">
            {views.map((view, index) => (
              <li key={view.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words text-sm">{view.name}</span>
                <Button type="button" variant="danger-outline" size="sm" aria-label={t('listView.views.deleteOne', { name: view.name })} onClick={() => onDelete(view, index)}>
                  {t('listView.views.delete')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
