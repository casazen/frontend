import { useTranslation } from 'react-i18next';
import { SettingsCard } from '@/components/shared/settings-card';
import { isPast, type SettlementDraft } from '../settlement-model';

interface Tile {
  id: string;
  label: string;
  value: string;
  detail?: string;
}

/** How the statement of the property is calculated today, read from the rows below: it never holds a value of its own. */
export function SettlementSummary({ draft, today }: { draft: SettlementDraft; today: string }) {
  const { t } = useTranslation();
  const key = 'ownerSettlement.summary';
  const current = <T extends { validFrom: string; validTo: string }>(rows: readonly T[]) => rows.filter((row) => row.validFrom <= today && !isPast(row, today));
  const rules = current(draft.rules);
  const rule = rules[0];
  if (!rule) return null;

  const revenue = current(draft.revenueItems);
  const charges = current(draft.percentCharges);
  const commissions = current(draft.channelCommissions);
  const none = t(`${key}.none`);
  const tiles: Tile[] = [
    {
      id: 'manager',
      label: t(`${key}.manager`),
      value: t(`${key}.managerValue`, { percent: rule.managerPercent || '0', base: t(`ownerSettlement.percentBase.${rule.percentBase}`) }),
      detail: t(rule.deductChannelCommission ? `${key}.net` : `${key}.gross`),
    },
    {
      id: 'commissions',
      label: t(`${key}.commissions`),
      value: t(`${key}.borneBy`, { party: t(`ownerSettlement.party.${rule.commissionsBorneBy}`) }),
      detail: commissions.map((row) => `${t(`ownerSettlement.channels.${row.channel}`)} ${row.percent}%`).join(', ') || undefined,
    },
    {
      id: 'revenue',
      label: t('ownerSettlement.revenueItems.title'),
      value: revenue.map((row) => row.name).filter(Boolean).join(', ') || none,
    },
    {
      id: 'charges',
      label: t(`${key}.charges`),
      value: charges.map((row) => `${row.description} ${row.percent}%`.trim()).join(', ') || none,
    },
    {
      id: 'touristTax',
      label: t(`${key}.touristTax`),
      value: t(rule.touristTaxIn === 'None' ? `${key}.touristTaxOut` : `${key}.touristTaxIn`, { party: t(`ownerSettlement.target.${rule.touristTaxIn}`) }),
    },
    { id: 'withholding', label: t('ownerSettlement.fields.cedolareSecca'), value: t(rule.cedolareSecca ? `${key}.yes` : `${key}.no`) },
  ];

  return (
    <SettingsCard
      title={t(`${key}.title`)}
      action={<span className="text-xs text-muted-foreground">{t(rules.length > 1 ? `${key}.sourceFirst` : `${key}.source`)}</span>}
      testId="settlement-summary"
    >
      <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.id} className="min-w-0 space-y-1 rounded-lg border p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tile.label}</dt>
            <dd className="break-words text-sm font-semibold">{tile.value}</dd>
            {tile.detail && <dd className="break-words text-xs text-muted-foreground">{tile.detail}</dd>}
          </div>
        ))}
      </dl>
    </SettingsCard>
  );
}
