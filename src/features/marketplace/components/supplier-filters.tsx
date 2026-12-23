import { useTranslation } from 'react-i18next';
import { FilterPill, FilterRow, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import type { SupplierPickerSort } from '@/types/service-request';
import { SUPPLIER_SORTS, type SupplierFilters } from '../lib/use-supplier-filters';

export function SupplierFiltersBar({ filters, total, verified }: { filters: SupplierFilters; total: number; verified: number }) {
  const { t } = useTranslation();
  const count = filters.verifiedOnly ? verified : total;

  return (
    <div className="space-y-3">
      <FilterRow
        testId="marketplace-filters"
        label={t('marketplace.filters.title')}
        pillsLabel={t('listView.chips.label')}
        pills={
          <>
            <FilterPill aria-pressed={!filters.verifiedOnly} count={total} onClick={() => filters.setVerifiedOnly(false)} data-testid="marketplace-all">
              {t('listView.filters.all')}
            </FilterPill>
            <FilterPill aria-pressed={filters.verifiedOnly} count={verified} onClick={() => filters.setVerifiedOnly(true)} data-testid="marketplace-verified-only">
              {t('marketplace.verifiedOnly')}
            </FilterPill>
          </>
        }
        end={
          <FiltersMenu
            count={filters.sort === SUPPLIER_SORTS[0] ? 0 : 1}
            description={t('marketplace.filters.description')}
            triggerTestId="marketplace-filters-open"
            panelTestId="marketplace-filters-sheet"
          >
            <Field label={t('marketplace.sortLabel')}>
              <Select value={filters.sort} onChange={(event) => filters.setSort(event.target.value as SupplierPickerSort)} data-testid="marketplace-sort">
                {SUPPLIER_SORTS.map((value) => (
                  <option key={value} value={value}>
                    {t(`marketplace.sort.${value}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </FiltersMenu>
        }
      />
      <p className="text-sm text-foreground/70" role="status" data-testid="marketplace-result-count">
        {t('marketplace.results.count', { count })}
      </p>
    </div>
  );
}
