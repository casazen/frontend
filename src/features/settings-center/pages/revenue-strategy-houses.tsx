import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import { FilterSearchInput } from '@/components/shared/filter-row';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PropertyCode } from '@/features/properties/components/property-code';
import { formatMoney } from '@/lib/money-format';
import type { RevenueStrategyHouse } from '@/types/revenue-strategy.types';
import { SettingsTable } from '../components/settings-table';
import { ceilingKey, floorKey, isBaseUnderFloor, matchesHouse, type StrategyDraft } from './revenue-strategy-model';
import { StrategySection } from './revenue-strategy-section';

interface RevenueStrategyHousesProps {
  houses: readonly RevenueStrategyHouse[];
  draft: StrategyDraft;
  onChange: (patch: StrategyDraft) => void;
  errorOf: (key: string) => string | undefined;
  phone: boolean;
}

export function RevenueStrategyHouses({ houses, draft, onChange, errorOf, phone }: RevenueStrategyHousesProps) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const shown = houses.filter((house) => matchesHouse(house, search));

  const priceField = (house: RevenueStrategyHouse, bound: 'floor' | 'ceiling') => {
    const key = (bound === 'floor' ? floorKey : ceilingKey)(house.propertyId);
    const name = t(`settingsCenter.revenueStrategy.houses.${bound}Of`, { name: house.name });
    return (
      <Field
        label={phone ? t(`settingsCenter.revenueStrategy.houses.${bound}Phone`) : <span className="sr-only">{name}</span>}
        error={errorOf(key)}
        className="font-normal md:w-36 md:gap-0 md:[&>p]:mt-1"
      >
        <Input
          inputMode="decimal"
          aria-label={phone ? name : undefined}
          value={draft[key]}
          onChange={(event) => onChange({ [key]: event.target.value })}
          className="max-md:h-11"
          data-testid={`strategy-${key}`}
        />
      </Field>
    );
  };
  const floorField = (house: RevenueStrategyHouse) => priceField(house, 'floor');
  const ceilingField = (house: RevenueStrategyHouse) => priceField(house, 'ceiling');
  const basePrice = (house: RevenueStrategyHouse) => formatMoney(house.nightlyRate, house.currency, i18n.language, t);
  const underFloor = (house: RevenueStrategyHouse) =>
    isBaseUnderFloor(house, draft) && <StatusPill tone="warning" icon={TriangleAlert}>{t('settingsCenter.revenueStrategy.houses.baseUnderFloor')}</StatusPill>;

  return (
    <StrategySection title={t(phone ? 'settingsCenter.revenueStrategy.houses.titlePhone' : 'settingsCenter.revenueStrategy.houses.title')} phone={phone} testId="strategy-houses">
      {houses.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.noProperties')}</p>
      ) : (
        <>
          <div className="md:w-64">
            <FilterSearchInput
              label={t('settingsCenter.revenueStrategy.houses.search')}
              placeholder={t('settingsCenter.revenueStrategy.houses.search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="max-md:min-h-11"
            />
          </div>
          {shown.length === 0 ? (
            <p role="status" className="text-sm text-muted-foreground">{t('settingsCenter.bulk.noMatch')}</p>
          ) : phone ? (
            <ul className="space-y-3">
              {shown.map((house) => (
                <li key={house.propertyId} className="space-y-2 rounded-lg border bg-card p-3.5">
                  <div className="flex items-center gap-2"><PropertyCode code={house.code} /><b className="min-w-0 wrap-anywhere">{house.name}</b></div>
                  <p className="text-sm text-muted-foreground">{t('settingsCenter.revenueStrategy.houses.basePricePhone', { price: basePrice(house) })}</p>
                  {underFloor(house)}
                  <div className="grid grid-cols-2 items-start gap-3">{floorField(house)}{ceilingField(house)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <SettingsTable
              label={t('settingsCenter.revenueStrategy.houses.title')}
              rows={shown}
              rowKey={(house) => house.propertyId}
              columns={[
                {
                  id: 'property',
                  label: t('settingsCenter.revenueStrategy.houses.columns.property'),
                  render: (house) => <span className="flex flex-wrap items-center gap-2"><PropertyCode code={house.code} /><span className="wrap-anywhere">{house.name}</span>{underFloor(house)}</span>,
                },
                { id: 'basePrice', label: t('settingsCenter.revenueStrategy.houses.columns.basePrice'), className: 'whitespace-nowrap text-end tabular-nums', render: basePrice },
                { id: 'floor', label: t('settingsCenter.revenueStrategy.houses.columns.floor'), render: floorField },
                { id: 'ceiling', label: t('settingsCenter.revenueStrategy.houses.columns.ceiling'), render: ceilingField },
              ]}
            />
          )}
          {!phone && <p className="text-sm text-muted-foreground">{t('settingsCenter.revenueStrategy.houses.note')}</p>}
        </>
      )}
    </StrategySection>
  );
}
