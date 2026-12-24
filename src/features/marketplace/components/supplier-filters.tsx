import { useId } from 'react';
import { Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilterPill, FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import type { SupplierPickerSort } from '@/types/service-request';
import { SUPPLIER_SHOWS, SUPPLIER_SORTS, type SupplierFilters, type SupplierShow } from '../lib/use-supplier-filters';
import { useSupplierPlace } from '../lib/use-supplier-place';
import { useSuppliersSettingsPath } from '../lib/use-suppliers-settings-path';
import { SupplierSearchBox } from './supplier-search-box';

interface SupplierFiltersBarProps {
  filters: SupplierFilters;
  counts: Record<SupplierShow, number | undefined>;
  words: string;
  onSearch: (words: string) => void;
}

const CONFIGURE = 'inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-primary-text hover:underline pointer-coarse:min-h-11';

export function SupplierFiltersBar({ filters, counts, words, onSearch }: SupplierFiltersBarProps) {
  const { t } = useTranslation();
  const verifiedId = useId();
  const { properties, towns } = useSupplierPlace();
  const settingsPath = useSuppliersSettingsPath();

  return (
    <div className="space-y-2.5">
      <FilterRow
        testId="marketplace-filters"
        label={t('marketplace.filters.title')}
        pillsLabel={t('listView.chips.label')}
        search={<SupplierSearchBox value={words} onSearch={onSearch} />}
        pills={SUPPLIER_SHOWS.filter((show) => counts[show] !== undefined || filters.show === show).map((show) => (
          <FilterPill key={show} aria-pressed={filters.show === show} count={counts[show]} onClick={() => filters.setShow(show)} data-testid={`marketplace-${show}`}>
            {t(`marketplace.show.${show}`)}
          </FilterPill>
        ))}
        end={
          <>
            {settingsPath ? (
              <Link to={settingsPath} className={`${CONFIGURE} max-md:hidden`} title={t('marketplace.configureTitle')} data-testid="marketplace-configure-suppliers">
                <Settings aria-hidden="true" className="size-3.5" />
                {t('marketplace.configure')}
              </Link>
            ) : null}
            <FiltersMenu
              count={filters.count}
              onClear={filters.clear}
              clearLabel={t('marketplace.filters.clear')}
              clearTestId="marketplace-filters-clear"
              doneLabel={t('marketplace.filters.show')}
              triggerTestId="marketplace-filters-open"
              panelTestId="marketplace-filters-sheet"
            >
              <FiltersFields>
                <Field label={t('marketplace.filters.zone')}>
                  <Select value={filters.zone} onChange={(event) => filters.setZone(event.target.value)} data-testid="marketplace-zone">
                    <option value="">{t('marketplace.filters.everyZone')}</option>
                    {(filters.zone && !towns.includes(filters.zone) ? [filters.zone, ...towns] : towns).map((town) => (
                      <option key={town} value={town}>{town}</option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('marketplace.filters.property')}>
                  <Select value={filters.propertyId} onChange={(event) => filters.setPropertyId(event.target.value)} data-testid="marketplace-property">
                    <option value="">{t('marketplace.filters.everyProperty')}</option>
                    {properties.map((property) => (
                      <option key={property.id} value={property.id}>{property.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('marketplace.sortLabel')}>
                  <Select value={filters.sort} onChange={(event) => filters.setSort(event.target.value as SupplierPickerSort)} data-testid="marketplace-sort">
                    {SUPPLIER_SORTS.map((value) => (
                      <option key={value} value={value}>{t(`marketplace.sort.${value}`)}</option>
                    ))}
                  </Select>
                </Field>
                <label htmlFor={verifiedId} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-11">
                  <Checkbox id={verifiedId} checked={filters.verifiedOnly} onCheckedChange={(checked) => filters.setVerifiedOnly(checked === true)} data-testid="marketplace-verified-only" />
                  {t('marketplace.verifiedOnly')}
                </label>
              </FiltersFields>
            </FiltersMenu>
          </>
        }
      />
      {settingsPath ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground md:hidden">
          {t('marketplace.trustedHint')}
          <Link to={settingsPath} className={CONFIGURE}>{t('marketplace.configure')}</Link>
        </p>
      ) : null}
    </div>
  );
}
