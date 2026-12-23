import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { ChevronRight, Filter, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

export interface FilterBarChip {
  id: string;
  label: string;
  icon?: LucideIcon;
  hint?: string;
  count?: number;
  active: boolean;
  onSelect: () => void;
  testId?: string;
}

interface FilterBarProps {
  search?: ReactNode;
  chips?: readonly FilterBarChip[];
  chipsLabel?: string;
  /** What «Filtri» holds; without it the button is not shown. */
  panel?: ReactNode;
  /** An action of the list that is not a filter, before «Filtri». */
  end?: ReactNode;
  filterCount?: number;
  note?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  buttonRef?: Ref<HTMLButtonElement>;
  testId?: string;
}

const PILL =
  'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-input bg-card px-3.5 text-sm font-semibold transition-colors hover:bg-muted max-md:min-h-11 pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

/**
 * The single row of filters of the staff boards: the search, the state as pills that scroll sideways when they do not fit, and
 * «Filtri» with everything else. On a phone the pills go under the search, when there is one, and «Filtri» is a sheet from the bottom.
 */
export function FilterBar({ search, chips = [], chipsLabel, panel, end, filterCount = 0, note, open = false, onOpenChange, buttonRef, testId = 'list-toolbar' }: FilterBarProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const strip = useRef<HTMLDivElement>(null);
  const activeId = chips.find((chip) => chip.active)?.id;

  useEffect(() => {
    const bar = strip.current;
    const active = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!bar || !active || bar.scrollWidth <= bar.clientWidth) return;
    const { left, right } = active.getBoundingClientRect();
    const bounds = bar.getBoundingClientRect();
    if (left < bounds.left) bar.scrollLeft += left - bounds.left;
    if (right > bounds.right) bar.scrollLeft += right - bounds.right;
  }, [activeId]);

  const button = (
    <button type="button" ref={buttonRef} className={cn(PILL, 'data-[state=open]:border-(--ink-700) data-[state=open]:bg-muted')} aria-haspopup="dialog" data-testid="list-filters-button"
      onClick={isPhone ? () => onOpenChange?.(true) : undefined}>
      <Filter className="size-3.5" aria-hidden="true" />
      {filterCount > 0 ? t('listView.filters.buttonCount', { count: filterCount }) : t('listView.filters.button')}
    </button>
  );
  const filters = !panel ? null : isPhone ? (
    <>
      {button}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-testid="list-filters-panel">
          <DialogHeader>
            <DialogTitle>{t('listView.filters.title')}</DialogTitle>
            <DialogDescription className="sr-only">{t('listView.filters.description')}</DialogDescription>
          </DialogHeader>
          {panel}
        </DialogContent>
      </Dialog>
    </>
  ) : (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" className="max-h-[var(--radix-popover-content-available-height)] w-90 overflow-y-auto" aria-label={t('listView.filters.title')} data-testid="list-filters-panel">
        {panel}
      </PopoverContent>
    </Popover>
  );

  return (
    <div className="flex min-w-0 items-center gap-2 max-md:flex-wrap" data-testid={testId}>
      {search}
      {chips.length > 0 ? (
        <div ref={strip} role="group" aria-label={chipsLabel ?? t('listView.chips.label')} data-testid="list-chips"
          className={cn('-m-1 flex min-w-0 gap-2 overflow-x-auto p-1 [scrollbar-width:none]', search ? 'max-md:order-last max-md:w-full max-md:shrink-0' : 'max-md:flex-1')}>
          {chips.map(({ id, label, icon: Icon, hint, count, active, onSelect, testId: chipTestId }) => (
            <button key={id} type="button" aria-pressed={active} title={hint} onClick={onSelect} data-testid={chipTestId ?? `list-chip-${id}`}
              className={cn(PILL, active && 'border-(--ink-700) bg-(--ink-700) text-white hover:bg-(--ink-700)')}>
              {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
              {label}
              {count !== undefined ? <span className="tabular-nums">{count}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      {note ? <p className="text-xs text-muted-foreground max-md:order-last max-md:w-full">{note}</p> : null}
      {end || filters ? <div className="ms-auto flex shrink-0 items-center gap-2">{end}{filters}</div> : null}
    </div>
  );
}

/** A row of «Filtri» that opens something else: the views, the columns, the order, the export. */
export function FilterBarItem({ label, value, onSelect, testId }: { label: string; value?: string; onSelect: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onSelect} data-testid={testId}
      className="flex min-h-11 w-full items-center gap-2 rounded-sm text-start text-sm font-semibold hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="min-w-0 flex-1">{label}</span>
      {value ? <span className="max-w-40 truncate text-[13px] font-normal text-muted-foreground">{value}</span> : null}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}
