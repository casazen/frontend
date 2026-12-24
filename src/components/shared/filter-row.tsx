import { forwardRef, useEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Funnel, Search, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

interface FilterRowProps {
  label: string;
  start?: ReactNode;
  search?: ReactNode;
  searchClassName?: string;
  pills?: ReactNode;
  pillsLabel?: string;
  pillsTestId?: string;
  end?: ReactNode;
  className?: string;
  testId?: string;
}

/** The one line of filters above a list. On a phone the pills go to a second line, which scrolls. */
export function FilterRow({ label, start, search, searchClassName, pills, pillsLabel, pillsTestId, end, className, testId }: FilterRowProps) {
  return (
    <div role="group" aria-label={label} data-testid={testId} className={cn('flex min-w-0 items-center gap-2 max-md:flex-wrap', className)}>
      {start ? <div className="min-w-0 shrink-0 max-md:shrink max-md:grow max-md:basis-40">{start}</div> : null}
      {search ? <div className={cn('min-w-0 shrink-0 max-md:shrink max-md:grow max-md:basis-40 md:w-70', searchClassName)}>{search}</div> : null}
      {pills ? (
        <PillLine label={pillsLabel} testId={pillsTestId} after={Boolean(start || search)}>
          {pills}
        </PillLine>
      ) : null}
      {end ? <div className="ms-auto flex shrink-0 items-center gap-2">{end}</div> : null}
    </div>
  );
}

function PillLine({ label, testId, after, children }: { label?: string; testId?: string; after: boolean; children: ReactNode }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = line.current;
    const active = element?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!element || !active || element.scrollWidth <= element.clientWidth) return;
    const bounds = element.getBoundingClientRect();
    const { left, right } = active.getBoundingClientRect();
    if (left < bounds.left) element.scrollLeft += left - bounds.left - 8;
    if (right > bounds.right) element.scrollLeft += right - bounds.right + 8;
  });
  return (
    <div
      ref={line}
      role="group"
      aria-label={label}
      data-testid={testId}
      className={cn(
        'relative -m-1 flex min-w-0 flex-1 gap-2 overflow-x-auto p-1 [scrollbar-width:thin] pointer-coarse:[scrollbar-width:none]',
        after && 'max-md:order-last max-md:basis-full',
      )}
    >
      {children}
    </div>
  );
}

interface FilterPillProps extends Omit<ComponentPropsWithoutRef<'button'>, 'type'> {
  count?: number;
  countLabel?: string;
  icon?: LucideIcon;
}

export const FilterPill = forwardRef<HTMLButtonElement, FilterPillProps>(({ count, countLabel, icon: Icon, className, children, ...props }, ref) => {
  const { t } = useTranslation();
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-(--stone-400) bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted pointer-coarse:min-h-11',
        'aria-pressed:border-(--ink-700) aria-pressed:bg-(--ink-700) aria-pressed:text-white',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      {...props}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
      {children}
      {count !== undefined ? (
        <>
          <span aria-hidden="true" className="tabular-nums">{count}</span>
          <span className="sr-only">{countLabel ?? t('listView.chips.count', { count })}</span>
        </>
      ) : null}
    </button>
  );
});
FilterPill.displayName = 'FilterPill';

export const FilterSearchInput = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<'input'> & { label: string }>(({ label, className, ...props }, ref) => (
  <label className="flex min-h-10 w-full items-center gap-2 rounded-md border border-(--stone-500) bg-card px-3 text-sm text-(--stone-600) focus-within:ring-2 focus-within:ring-ring pointer-coarse:min-h-11">
    <Search className="size-4 shrink-0" aria-hidden="true" />
    <span className="sr-only">{label}</span>
    <input
      ref={ref}
      type="search"
      autoComplete="off"
      className={cn('min-h-9 w-full min-w-0 border-0 bg-transparent text-foreground outline-none placeholder:text-(--stone-600) max-md:text-base', className)}
      {...props}
    />
  </label>
));
FilterSearchInput.displayName = 'FilterSearchInput';

interface FiltersMenuProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  count?: number;
  description?: string;
  onClear?: () => void;
  clearLabel?: string;
  clearTestId?: string;
  /** With it «Azzera» and this one are two buttons at the end of the panel. The filters are already on: it only closes. */
  doneLabel?: string;
  onCloseAutoFocus?: (event: Event) => void;
  triggerTestId?: string;
  panelTestId?: string;
  /** Another menu of the same line, with its own name and icon, instead of «Filtri». */
  menu?: { title: string; icon: LucideIcon; label?: string };
  children: ReactNode;
}

/** The one «Filtri» button: everything about the list that is not the search or a state is behind it. */
export const FiltersMenu = forwardRef<HTMLButtonElement, FiltersMenuProps>(
  ({ open: openNow, onOpenChange, count = 0, description, onClear, clearLabel, clearTestId, doneLabel, onCloseAutoFocus, triggerTestId, panelTestId, menu, children }, ref) => {
    const { t } = useTranslation();
    const [openHere, setOpenHere] = useState(false);
    const open = openNow ?? openHere;
    const changeOpen = (next: boolean) => {
      setOpenHere(next);
      onOpenChange?.(next);
    };
    const isPhone = useMediaQuery(PHONE_QUERY);
    const title = menu?.title ?? t('listView.filters.title');
    const filtersText = count > 0 ? t('listView.filters.buttonCount', { count }) : t('listView.filters.button');
    const text = menu ? (isPhone || !menu.label ? null : <span className="max-w-48 truncate">{menu.label}</span>) : filtersText;
    const icon = menu?.icon ?? Funnel;
    const name = menu ? title : undefined;
    const content = (
      <>
        {children}
        {doneLabel ? (
          <div className="mt-3 flex justify-between gap-2 max-md:*:min-h-11">
            <Button type="button" variant="outline" size="sm" onClick={onClear} data-testid={clearTestId}>
              {clearLabel ?? t('listView.clear')}
            </Button>
            <Button type="button" variant="ink" size="sm" onClick={() => changeOpen(false)}>
              {doneLabel}
            </Button>
          </div>
        ) : onClear ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="mt-2 h-auto px-0 pointer-coarse:min-h-11"
            onClick={() => {
              onClear();
              changeOpen(false);
            }}
            data-testid={clearTestId}
          >
            {clearLabel ?? t('listView.clear')}
          </Button>
        ) : null}
      </>
    );
    const tone = cn(count > 0 && 'border-(--ink-700) bg-(--ink-700) text-white hover:bg-(--ink-700)');

    if (isPhone) {
      return (
        <>
          <FilterPill ref={ref} icon={icon} aria-label={name} aria-haspopup="dialog" aria-expanded={open} className={tone} onClick={() => changeOpen(true)} data-testid={triggerTestId}>
            {text}
          </FilterPill>
          <Dialog open={open} onOpenChange={changeOpen}>
            <DialogContent data-testid={panelTestId} onCloseAutoFocus={onCloseAutoFocus}>
              <DialogHeader>
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription className={description ? undefined : 'sr-only'}>{description ?? (menu ? title : t('listView.filters.description'))}</DialogDescription>
              </DialogHeader>
              <div className="min-w-0">{content}</div>
            </DialogContent>
          </Dialog>
        </>
      );
    }
    return (
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <FilterPill ref={ref} icon={icon} aria-label={name} className={tone} data-testid={triggerTestId}>
            {text}
          </FilterPill>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={title}
          data-testid={panelTestId}
          onCloseAutoFocus={onCloseAutoFocus}
          className="max-h-(--radix-popover-content-available-height) w-90 overflow-y-auto rounded-[10px] border-(--stone-300) shadow-lg"
        >
          {content}
        </PopoverContent>
      </Popover>
    );
  },
);
FiltersMenu.displayName = 'FiltersMenu';

/** What a page of numbers shows now, at the start of its row: the choices themselves are in «Filtri». */
export function FilterSummary({ items, testId }: { items: ReadonlyArray<string | null | undefined>; testId?: string }) {
  const [first, ...others] = items.filter(Boolean);
  return (
    <p className="min-w-0 break-words text-sm text-muted-foreground" data-testid={testId}>
      <strong className="font-semibold text-foreground">{first}</strong>
      {others.length > 0 ? ` · ${others.join(' · ')}` : null}
    </p>
  );
}

export function FiltersFields({ children, testId }: { children: ReactNode; testId?: string }) {
  return <div className="space-y-3" data-testid={testId}>{children}</div>;
}

export function FiltersSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-4 border-t pt-3">
      <p aria-hidden="true" className="mb-1 text-xs font-semibold text-foreground/70">{title}</p>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

export const FiltersItem = forwardRef<HTMLButtonElement, Omit<ComponentPropsWithoutRef<'button'>, 'type'> & { icon?: LucideIcon }>(({ icon: Icon, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      '-mx-2 flex min-h-10 items-center gap-2 rounded-md px-2 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:font-semibold pointer-coarse:min-h-11',
      className,
    )}
    {...props}
  >
    {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
    <span className="min-w-0 flex-1 break-words">{children}</span>
  </button>
));
FiltersItem.displayName = 'FiltersItem';
