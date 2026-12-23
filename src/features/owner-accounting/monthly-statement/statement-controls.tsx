import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useOwnerNames } from '@/queries/use-owner-accounting';
import { shiftPeriod, type Period } from '../owner-accounting-model';
import { useOwnerFormat } from '../use-owner-format';

export function MonthSwitcher({ period, onChange, label, bare = false }: { period: Period; onChange: (next: Period) => void; label?: string; bare?: boolean }) {
  const { t } = useTranslation();
  const { month } = useOwnerFormat();
  return (
    <div className="space-y-1">
      <span className={bare ? 'sr-only' : 'block text-xs font-medium text-foreground/75'}>{label ?? t('ownerMonthly.filters.month')}</span>
      <nav aria-label={t('ownerAccounting.period.label')} className="flex items-center gap-2" data-testid="monthly-period-switcher">
        <Button type="button" variant="outline" size="icon" className="size-11 sm:size-10" aria-label={t('ownerAccounting.period.previous')} onClick={() => onChange(shiftPeriod(period, -1))} data-testid="monthly-period-previous">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <span className="min-w-32 text-center text-sm font-medium capitalize" aria-live="polite" data-testid="monthly-period-current">
          {month(period.year, period.month)}
        </span>
        <Button type="button" variant="outline" size="icon" className="size-11 sm:size-10" aria-label={t('ownerAccounting.period.next')} onClick={() => onChange(shiftPeriod(period, 1))} data-testid="monthly-period-next">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </nav>
    </div>
  );
}

export function OwnerFilter({ value, onChange, allowAll, bare = false }: { value: string; onChange: (ownerId: string) => void; allowAll: boolean; bare?: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const owners = useOwnerNames();
  const list = [...(owners.data ?? [])]
    .map((owner) => ({ id: owner.id, name: `${owner.firstName} ${owner.lastName}`.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="min-w-56 space-y-1">
      <label htmlFor={id} className={bare ? 'sr-only' : 'block text-xs font-medium text-foreground/75'}>{t('ownerMonthly.filters.owner')}</label>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 sm:min-h-10" data-testid="monthly-owner-filter">
        <option value="">{allowAll ? t('ownerMonthly.filters.allOwners') : t('ownerMonthly.filters.chooseOwner')}</option>
        {list.map((owner) => (
          <option key={owner.id} value={owner.id}>{owner.name || owner.id}</option>
        ))}
      </Select>
    </div>
  );
}
