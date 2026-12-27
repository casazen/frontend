import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { formatStayDate } from '@/lib/stay-dates';
import type { RevenuePeriod, RevenueStrategyHouse } from '@/types/revenue-strategy.types';
import { SettingsTable } from '../components/settings-table';
import { RevenuePeriodDialog } from './revenue-period-dialog';
import { PERIODS_MAX } from './revenue-strategy-model';
import { StrategySection } from './revenue-strategy-section';

interface RevenueStrategyPeriodsProps {
  periods: readonly RevenuePeriod[];
  houses: readonly RevenueStrategyHouse[];
  phone: boolean;
}

export function RevenueStrategyPeriods({ periods, houses, phone }: RevenueStrategyPeriodsProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState<RevenuePeriod | 'new' | null>(null);
  const newPeriod = useRef<HTMLButtonElement>(null);
  const full = periods.length >= PERIODS_MAX;

  const day = (date: string) => formatStayDate(date, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const dates = ({ from, to }: RevenuePeriod) => t('settingsCenter.revenueStrategy.periods.dates', { from: day(from), to: day(to) });
  const demand = ({ demand: level }: RevenuePeriod) => <StatusPill tone={level === 'high' ? 'warning' : 'neutral'}>{t(`settingsCenter.revenueStrategy.periods.demand.${level}`)}</StatusPill>;
  const properties = ({ propertyIds }: RevenuePeriod) =>
    propertyIds ? t('settingsCenter.groups.count', { count: propertyIds.length }) : t('settingsCenter.revenueStrategy.periods.all');
  const edit = (period: RevenuePeriod) => (
    <Button type="button" variant="outline" size="sm" className="max-md:min-h-11" aria-label={t('settingsCenter.revenueStrategy.periods.edit', { name: period.name })} onClick={() => setOpen(period)}>
      {t('settingsCenter.groups.edit')}
    </Button>
  );

  return (
    <StrategySection
      title={t('settingsCenter.revenueStrategy.periods.title')}
      description={t(phone ? 'settingsCenter.revenueStrategy.periods.descriptionPhone' : 'settingsCenter.revenueStrategy.periods.description')}
      phone={phone}
      testId="strategy-periods"
    >
      {periods.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('settingsCenter.revenueStrategy.periods.empty')}</p>
      ) : phone ? (
        <ul className="space-y-3">
          {periods.map((period) => (
            <li key={period.id} className="space-y-1.5 rounded-lg border bg-card p-3.5 text-sm">
              <div className="flex items-start justify-between gap-2"><b className="min-w-0 text-base wrap-anywhere">{period.name}</b>{demand(period)}</div>
              <p>{dates(period)}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t('settingsCenter.revenueStrategy.periods.propertiesPhone', { properties: properties(period) })}</span>
                {edit(period)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <SettingsTable
          label={t('settingsCenter.revenueStrategy.periods.title')}
          rows={periods}
          rowKey={(period) => period.id}
          columns={[
            { id: 'period', label: t('settingsCenter.revenueStrategy.periods.columns.period'), render: (period) => <span className="wrap-anywhere">{period.name}</span> },
            { id: 'dates', label: t('settingsCenter.revenueStrategy.periods.columns.dates'), render: dates },
            { id: 'demand', label: t('settingsCenter.revenueStrategy.periods.columns.demand'), render: demand },
            { id: 'properties', label: t('settingsCenter.revenueStrategy.periods.columns.properties'), render: properties },
            { id: 'actions', label: <span className="sr-only">{t('settingsCenter.revenueStrategy.periods.columns.actions')}</span>, render: edit },
          ]}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button ref={newPeriod} type="button" variant="outline" size="sm" className="max-md:min-h-11 max-md:w-full" disabled={full} onClick={() => setOpen('new')} data-testid="strategy-period-new">
          <Plus aria-hidden="true" />{t('settingsCenter.revenueStrategy.periods.new')}
        </Button>
        {full && <p className="text-sm text-muted-foreground">{t('settingsCenter.revenueStrategy.periods.limit', { max: PERIODS_MAX })}</p>}
      </div>
      {open && (
        <RevenuePeriodDialog
          period={open === 'new' ? undefined : open}
          houses={houses}
          phone={phone}
          onClose={() => setOpen(null)}
          onDeleted={() => {
            setOpen(null);
            // The button that opened the dialog went away with its row: once the dialog has closed, the focus needs another place.
            setTimeout(() => newPeriod.current?.focus());
          }}
        />
      )}
    </StrategySection>
  );
}
