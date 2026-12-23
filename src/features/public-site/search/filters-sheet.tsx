import { forwardRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Baby, Cigarette, Heart, KeyRound, PartyPopper, PawPrint, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { PublicStaysSort } from '@/types/public-stays.types';
import { usePortalRootProps } from '@/features/public-site/site-appearance-context';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { listAmenities } from '@/lib/public-amenities';
import { siteLocale } from '@/lib/site-language';
import { cn } from '@/lib/utils';
import { PRICE_STEP, AREA_STEP, dropUnsupported, isUnsupported } from './filters-model';
import { writeFacetPrice, type SearchFacets } from './search-facets';
import { useScopedStays, type SearchScope } from './search-scope';
import {
  FILTER_AMENITIES,
  FILTER_RULES,
  NO_FILTERS,
  SORTS,
  activeFilterCount,
  toStaysQuery,
  type FilterRule,
  type SearchFilters,
} from './search-state';
import type { useSearchState } from './use-search-state';

const COUNT_DELAY_MS = 250;
const ROOM_CHOICES = [1, 2, 3];
const BATH_CHOICES = [1, 2];

const RULE_ICONS: Record<FilterRule, LucideIcon> = {
  pets: PawPrint,
  children: Baby,
  selfCheckin: KeyRound,
  smoking: Cigarette,
  parties: PartyPopper,
};

interface FiltersSheetProps {
  scope: SearchScope;
  state: ReturnType<typeof useSearchState>;
  facets: SearchFacets;
  favoritesCount?: number;
}

export function FiltersSheet({ scope, state, facets, favoritesCount = 0 }: FiltersSheetProps) {
  const portal = usePortalRootProps();
  const [open, setOpen] = useState(false);
  const canPickFavorites = scope.kind === 'org' && (favoritesCount > 0 || state.search.onlyFavorites);
  const count = activeFilterCount(state.search.filters) + (canPickFavorites && state.search.onlyFavorites ? 1 : 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <FiltersButton count={count} />
      </DialogTrigger>
      <DialogContent {...portal} className={cn(portal.className, 'sr-filters sm:max-w-2xl')}>
        {open ? <FiltersForm canPickFavorites={canPickFavorites} scope={scope} state={state} facets={facets} onClose={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

const FiltersButton = forwardRef<HTMLButtonElement, { count: number } & ButtonHTMLAttributes<HTMLButtonElement>>(function FiltersButton({ count, ...props }, ref) {
  const { t } = useTranslation();
  return (
    <button ref={ref} type="button" className={cn('sr-filter', count > 0 && 'sr-filter--on')} data-testid="search-filters-open" {...props}>
      <SlidersHorizontal aria-hidden="true" />
      <span>{count > 0 ? t('siteSearch.filters.openCount', { count }) : t('siteSearch.filters.open')}</span>
    </button>
  );
});

const FILTERS_PANEL_ID = 'sr-filters-panel';

export const FiltersPanelButton = forwardRef<HTMLButtonElement, Pick<FiltersSheetProps, 'state'> & { open: boolean; onToggle: () => void }>(function FiltersPanelButton(
  { state, open, onToggle },
  ref,
) {
  return <FiltersButton ref={ref} count={activeFilterCount(state.search.filters)} aria-expanded={open} aria-controls={FILTERS_PANEL_ID} onClick={onToggle} />;
});

export function FiltersPanel({ scope, state, facets, open, onClose }: FiltersSheetProps & { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <section id={FILTERS_PANEL_ID} className="sr-filters sr-filters--panel" aria-labelledby="sr-filters-title" data-testid="search-filters-panel">
      <FiltersForm inline scope={scope} state={state} facets={facets} onClose={onClose} />
    </section>
  );
}

function FiltersForm({ scope, state, facets, onClose, inline = false, canPickFavorites = false }: Omit<FiltersSheetProps, 'favoritesCount'> & { onClose: () => void; inline?: boolean; canPickFavorites?: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = siteLocale(i18n.language);
  const { stay, search, setSearch } = state;
  const hasDates = Boolean(stay.checkIn && stay.checkOut);
  const [draft, setDraft] = useState<SearchFilters>(search.filters);
  const [sort, setSort] = useState<PublicStaysSort>(search.sort);
  const [onlyFavorites, setOnlyFavorites] = useState(search.onlyFavorites);

  const settled = useDebouncedValue(draft, COUNT_DELAY_MS);
  const preview = useScopedStays(scope, toStaysQuery(stay, { ...search, filters: settled }), { keepPrevious: true, pageSize: 1 });
  const unsupported = preview.data?.unsupportedFilters ?? [];
  const clean = dropUnsupported(draft, unsupported);
  const waiting = settled !== draft || preview.isFetching;
  // The favorites are kept in this browser: the API cannot count them.
  const left = preview.data && !(canPickFavorites && onlyFavorites) ? (hasDates ? preview.data.availableCount : preview.data.totalCount) : null;
  const button =
    left === null ? t('siteSearch.filters.show') : left > 0 ? t('siteSearch.filters.showCount', { count: left }) : t('siteSearch.filters.showNone');

  const { prices, areas } = facets;
  const update = (patch: Partial<SearchFilters>) => setDraft((current) => ({ ...current, ...patch }));
  const toggle = <T extends string>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  const euros = (value: number) => writeFacetPrice(value, facets, locale, t);
  const amenityOptions = FILTER_AMENITIES.flatMap((name) => {
    const meta = listAmenities([name])[0];
    return meta && !isUnsupported(unsupported, 'amenities', name) ? [{ name, meta }] : [];
  });
  const ruleOptions = FILTER_RULES.filter((rule) => !isUnsupported(unsupported, 'rules', rule));

  const priceText =
    draft.minPrice && draft.maxPrice
      ? t('siteSearch.filters.priceBetween', { from: euros(draft.minPrice), to: euros(draft.maxPrice) })
      : draft.minPrice
        ? t('siteSearch.filters.priceFrom', { price: euros(draft.minPrice) })
        : draft.maxPrice
          ? t('siteSearch.filters.priceUpTo', { price: euros(draft.maxPrice) })
          : t('siteSearch.filters.any');

  const clear = (
    <Button
      type="button"
      variant="ghost"
      onClick={() => {
        setDraft({ ...NO_FILTERS, tags: draft.tags });
        setSort('recommended');
        setOnlyFavorites(false);
      }}
      disabled={activeFilterCount(draft) === 0 && sort === 'recommended' && !onlyFavorites}
      data-testid="search-filters-clear"
    >
      {t('siteSearch.filters.clear')}
    </Button>
  );
  const apply = (
    <Button
      type="button"
      className="public-site-cta border-0"
      aria-busy={waiting || undefined}
      onClick={() => {
        setSearch({ filters: clean, sort, onlyFavorites });
        onClose();
      }}
      data-testid="search-filters-apply"
    >
      {button}
    </Button>
  );

  return (
    <>
      {inline ? (
        <header className="sr-filters__head">
          <h2 id="sr-filters-title" className="public-display text-xl">
            {t('siteSearch.filters.title')}
          </h2>
          <p className="sr-only">{t('siteSearch.filters.description')}</p>
        </header>
      ) : (
        <DialogHeader>
          <DialogTitle className="public-display text-xl">{t('siteSearch.filters.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('siteSearch.filters.description')}</DialogDescription>
        </DialogHeader>
      )}

      <form className="sr-ff" onSubmit={(event) => event.preventDefault()} noValidate data-testid="search-filters-form">
        {canPickFavorites ? (
          <div className="sr-ff__chips">
            <CheckChip checked={onlyFavorites} onChange={() => setOnlyFavorites((on) => !on)} testId="search-only-favorites">
              <Heart aria-hidden="true" />
              {t('siteSearch.onlyFavorites')}
            </CheckChip>
          </div>
        ) : null}
        {prices ? (
          <Group legend={t('siteSearch.filters.price')} output={priceText}>
            <RangeField
              label={t('siteSearch.filters.priceMin')}
              value={draft.minPrice ?? prices.min}
              min={prices.min}
              max={prices.max}
              step={PRICE_STEP}
              output={draft.minPrice ? euros(draft.minPrice) : t('siteSearch.filters.noMin')}
              onChange={(value) => update({ minPrice: value <= prices.min ? null : Math.min(value, draft.maxPrice ?? prices.max) })}
            />
            <RangeField
              label={t('siteSearch.filters.priceMax')}
              value={draft.maxPrice ?? prices.max}
              min={prices.min}
              max={prices.max}
              step={PRICE_STEP}
              output={draft.maxPrice ? euros(draft.maxPrice) : t('siteSearch.filters.noMax')}
              onChange={(value) => update({ maxPrice: value >= prices.max ? null : Math.max(value, draft.minPrice ?? prices.min) })}
            />
          </Group>
        ) : (draft.minPrice || draft.maxPrice) && facets.currencyState !== 'pending' ? (
          <Group legend={t('siteSearch.filters.price')}>
            <div className="sr-ff__chips">
              <CheckChip checked onChange={() => update({ minPrice: null, maxPrice: null })}>
                {priceText}
              </CheckChip>
            </div>
          </Group>
        ) : null}

        <div className="sr-ff__row">
          <Group legend={t('siteSearch.filters.bedrooms')}>
            <ChoiceChips
              name="bedrooms"
              value={draft.bedrooms}
              choices={ROOM_CHOICES}
              any={t('siteSearch.filters.any')}
              label={(n) => t('siteSearch.filters.orMore', { n })}
              onChange={(bedrooms) => update({ bedrooms })}
            />
          </Group>
          <Group legend={t('siteSearch.filters.bathrooms')}>
            <ChoiceChips
              name="bathrooms"
              value={draft.bathrooms}
              choices={BATH_CHOICES}
              any={t('siteSearch.filters.any')}
              label={(n) => t('siteSearch.filters.orMore', { n })}
              onChange={(bathrooms) => update({ bathrooms })}
            />
          </Group>
        </div>

        {areas ? (
          <Group legend={t('siteSearch.filters.area')} output={draft.minSqm ? t('siteSearch.filters.areaAtLeast', { n: draft.minSqm }) : t('siteSearch.filters.any')}>
            <RangeField
              label={t('siteSearch.filters.area')}
              hideLabel
              value={draft.minSqm ?? areas.min}
              min={areas.min}
              max={areas.max}
              step={AREA_STEP}
              output=""
              onChange={(value) => update({ minSqm: value <= areas.min ? null : value })}
            />
          </Group>
        ) : draft.minSqm ? (
          <Group legend={t('siteSearch.filters.area')}>
            <div className="sr-ff__chips">
              <CheckChip checked onChange={() => update({ minSqm: null })}>
                {t('siteSearch.filters.areaAtLeast', { n: draft.minSqm })}
              </CheckChip>
            </div>
          </Group>
        ) : null}

        <Group legend={t('siteSearch.filters.amenities')}>
          <div className="sr-ff__chips">
            {amenityOptions.map(({ name, meta }) => {
              const Icon = meta.icon;
              return (
                <CheckChip key={name} checked={draft.amenities.includes(name)} onChange={() => update({ amenities: toggle(draft.amenities, name) })}>
                  <Icon aria-hidden="true" />
                  {meta.labelKey ? t(meta.labelKey) : meta.fallbackLabel}
                </CheckChip>
              );
            })}
          </div>
        </Group>

        <Group legend={t('siteSearch.filters.rules')}>
          <div className="sr-ff__chips">
            {ruleOptions.map((rule) => {
              const Icon = RULE_ICONS[rule];
              return (
                <CheckChip key={rule} checked={draft.rules.includes(rule)} onChange={() => update({ rules: toggle(draft.rules, rule) })}>
                  <Icon aria-hidden="true" />
                  {t(`siteSearch.filters.rule.${rule}`)}
                </CheckChip>
              );
            })}
          </div>
        </Group>

        <Group legend={t('siteSearch.sort.label')}>
          <select
            className="sr-sort"
            aria-label={t('siteSearch.sort.label')}
            value={sort}
            onChange={(event) => setSort(event.target.value as PublicStaysSort)}
            data-testid="search-sort"
          >
            {SORTS.map((value) => (
              <option key={value} value={value}>
                {t(`siteSearch.sort.${value}`)}
              </option>
            ))}
          </select>
        </Group>
      </form>

      <p className="sr-only" role="status" aria-live="polite">
        {waiting ? '' : button}
      </p>
      {inline ? (
        <div className="sr-filters__foot sr-filters__foot--panel">
          {clear}
          {apply}
        </div>
      ) : (
        <DialogFooter className="sr-filters__foot">
          {clear}
          {apply}
        </DialogFooter>
      )}
    </>
  );
}

function Group({ legend, output, children }: { legend: string; output?: string; children: ReactNode }) {
  return (
    <fieldset className="sr-fs">
      <legend className="sr-fs__t">
        <span>{legend}</span>
        {output ? <output className="sr-fs__o">{output}</output> : null}
      </legend>
      {children}
    </fieldset>
  );
}

function RangeField({
  label,
  hideLabel = false,
  value,
  min,
  max,
  step,
  output,
  onChange,
}: {
  label: string;
  hideLabel?: boolean;
  value: number;
  min: number;
  max: number;
  step: number;
  output: string;
  onChange: (value: number) => void;
}) {
  const id = `sr-range-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="sr-range">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
        {output ? <output>{output}</output> : null}
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

function ChoiceChips({
  name,
  value,
  choices,
  any,
  label,
  onChange,
}: {
  name: string;
  value: number | null;
  choices: readonly number[];
  any: string;
  label: (n: number) => string;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="sr-ff__chips">
      {[null, ...choices].map((choice) => (
        <label key={choice ?? 'any'} className="sr-chipf">
          <input type="radio" className="sr-only" name={name} checked={value === choice} onChange={() => onChange(choice)} />
          {choice === null ? any : label(choice)}
        </label>
      ))}
    </div>
  );
}

function CheckChip({ checked, onChange, children, testId }: { checked: boolean; onChange: () => void; children: ReactNode; testId?: string }) {
  return (
    <label className="sr-chipf">
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} data-testid={testId} />
      {children}
    </label>
  );
}
