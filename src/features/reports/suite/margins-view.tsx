import { useTranslation } from 'react-i18next';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { MarginAmounts, MarginsAnswer } from '@/types/report-suite-money.types';
import { REPORT_COLORS } from './report-colors';
import { BarList, Kpi, KpiGrid, ReportCard, ReportTable, type BarRow, type ReportTableColumn } from './report-parts';
import { percentChange, pointsChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function MarginsView() {
  return <ReportSuiteLayout<MarginsAnswer> view="margins">{(content) => <MarginsContent {...content} />}</ReportSuiteLayout>;
}

interface PropertyRow {
  key: string;
  name: string;
  amounts: MarginAmounts;
}

function MarginsContent({ data: { view }, format }: ReportViewContent<MarginsAnswer>) {
  const { t } = useTranslation();
  const { total, previous, months, gaps, ownersHidden } = view;
  const { amounts } = total;
  const before = previous?.amounts;
  const on = format.onComparison;
  const moneyOrNull = (value: number | null) => (value === null ? null : format.money(value));
  const estimatedChannels = gaps.staysWithEstimatedChannelCost > 0;
  const forecast = !ownersHidden && months !== null && months.open.length > 0;

  const slices: BarRow[] = [
    { key: 'revenue', value: amounts.revenue, color: REPORT_COLORS.previous },
    { key: 'channels', value: amounts.channelCosts, color: REPORT_COLORS.booking },
    { key: 'services', value: amounts.serviceCosts, color: REPORT_COLORS.isolated },
    ...(amounts.toOwners === null ? [] : [{ key: 'owners', value: amounts.toOwners, color: REPORT_COLORS.airbnb }]),
    ...(amounts.toAgency === null ? [] : [{ key: 'agency', value: amounts.toAgency, color: REPORT_COLORS.current }]),
  ].map((slice) => {
    const outOfHundred = (slice.value / amounts.revenue) * 100;
    return { ...slice, value: outOfHundred, label: t(`reportsSuiteMoney.margins.slices.${slice.key}`), text: format.moneyExact(outOfHundred) };
  });

  const rows: PropertyRow[] = [
    ...view.rows.map((row) => ({ key: row.propertyId, name: row.propertyName, amounts: row.amounts })),
    ...(view.rows.length > 1 ? [{ key: 'total', name: t('reportsSuiteMoney.total'), amounts }] : []),
  ];
  const money = (key: keyof MarginAmounts, label: string): ReportTableColumn<PropertyRow> => ({
    key, label, number: true, cell: (row) => emphasis(row, row.amounts[key] === null ? '–' : format.money(row.amounts[key])),
  });
  const columns: ReportTableColumn<PropertyRow>[] = [
    { key: 'property', label: t('reportsSuiteMoney.columns.property'), cell: (row) => emphasis(row, row.name) },
    money('revenue', t('reportsSuiteMoney.columns.revenue')),
    money('channelCosts', t('reportsSuiteMoney.margins.columns.channels')),
    money('serviceCosts', t('reportsSuiteMoney.margins.slices.services')),
    ...(ownersHidden ? [] : [
      money('toOwners', t('reportsSuiteMoney.margins.columns.owner')),
      money('toAgency', t('reportsSuiteMoney.margins.slices.agency')),
      { key: 'margin', label: t('reportsSuiteMoney.margins.columns.margin'), number: true, cell: (row: PropertyRow) => emphasis(row, row.amounts.margin === null ? '–' : format.percent(row.amounts.margin, 1)) },
    ]),
  ];

  const notes = [
    ...(ownersHidden ? [t('reportsSuiteMoney.margins.ownersHidden')] : []),
    ...(gaps.staysWithoutChannelCost > 0 ? [t('reportsSuiteMoney.margins.gaps.noChannelCost', { count: gaps.staysWithoutChannelCost })] : []),
    ...(estimatedChannels ? [t('reportsSuiteMoney.margins.gaps.estimatedChannelCost', { count: gaps.staysWithEstimatedChannelCost })] : []),
    ...(gaps.costsWithoutAmount > 0 ? [t('reportsSuiteMoney.margins.gaps.noAmount', { count: gaps.costsWithoutAmount })] : []),
    ...(gaps.costsInOtherCurrency > 0 ? [t('reportsSuiteMoney.margins.gaps.otherCurrency', { count: gaps.costsInOtherCurrency })] : []),
  ];

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.margins')}>
        {ownersHidden ? null : (
          <>
            <Kpi
              label={t('reportsSuiteMoney.margins.kpi.agency')}
              value={moneyOrNull(amounts.toAgency)}
              estimate={forecast || estimatedChannels}
              delta={{ value: percentChange(amounts.toAgency, before?.toAgency), on }}
              note={amounts.margin === null ? undefined : t('reportsSuiteMoney.ofRevenue', { share: format.percent(amounts.margin, 1) })}
              testId="margins-agency"
            />
            <Kpi
              label={t('reportsSuiteMoney.margins.kpi.perProperty')}
              value={moneyOrNull(total.agencyPerProperty)}
              delta={{ value: percentChange(total.agencyPerProperty, previous?.agencyPerProperty), on }}
              note={t('reportsSuiteMoney.margins.kpi.perPropertyNote')}
            />
          </>
        )}
        <Kpi
          label={t('reportsSuiteMoney.margins.slices.services')}
          value={format.money(amounts.serviceCosts)}
          delta={{ value: percentChange(amounts.serviceCosts, before?.serviceCosts), better: 'down', on }}
          note={total.serviceCostPerStay === null ? undefined : t('reportsSuiteMoney.margins.kpi.perStay', { amount: format.money(total.serviceCostPerStay) })}
        />
        {ownersHidden ? null : (
          <Kpi
            label={t('reportsSuiteMoney.margins.kpi.recovered')}
            value={total.cleaningRecovered === null ? null : format.percent(total.cleaningRecovered)}
            delta={{ value: pointsChange(total.cleaningRecovered, previous?.cleaningRecovered), unit: 'points', on }}
            note={t('reportsSuiteMoney.margins.kpi.recoveredNote')}
          />
        )}
        <Kpi
          label={t('reportsSuiteMoney.margins.kpi.extraordinary')}
          value={format.number(total.extraordinaryCount)}
          delta={{ value: percentChange(total.extraordinaryCount, previous?.extraordinaryCount), better: 'down', on }}
          note={format.money(total.extraordinaryAmount)}
        />
        {ownersHidden || months === null ? null : (
          <Kpi
            label={t('reportsSuiteMoney.margins.kpi.closed')}
            value={t('reportsSuiteMoney.outOf', { done: months.closed, total: months.total })}
            note={months.open.length === 0 ? undefined : t('reportsSuiteMoney.margins.kpi.forecast', { count: months.open.length, months: monthNames(months.open, format.month) })}
            testId="margins-months"
          />
        )}
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title={t('reportsSuiteMoney.margins.hundred', { amount: format.money(100) })} testId="margins-hundred">
          {amounts.revenue > 0 ? <BarList rows={slices} max={100} /> : <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.margins.noRevenue')}</p>}
        </ReportCard>
        <ReportCard title={t('reportsSuiteMoney.margins.topCosts')} testId="margins-top-costs">
          {view.topCosts.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.margins.noTopCosts')}</p>
          ) : (
            <ul className="divide-y divide-(--stone-200)">
              {view.topCosts.map((cost) => (
                <li key={cost.id} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <span className="min-w-0 break-words">
                    {cost.name || getServiceCategoryLabel(cost.category, t)}, {cost.propertyName}
                    <small className="block text-[12.5px] text-(--stone-700)">{[format.day(cost.day), cost.supplier].filter(Boolean).join(' · ')}</small>
                  </span>
                  <b className="whitespace-nowrap font-semibold tabular-nums">{format.money(cost.amount)}</b>
                </li>
              ))}
            </ul>
          )}
        </ReportCard>
      </div>

      <ReportCard title={t('reportsSuiteMoney.margins.byProperty')} description={t('reportsSuiteMoney.margins.byPropertyNote')} testId="margins-by-property">
        <ReportTable caption={t('reportsSuiteMoney.margins.byProperty')} columns={columns} rows={rows} rowKey={(row) => row.key} />
        {notes.length > 0 ? (
          <ul className="mt-3 space-y-1 text-[13px] text-(--stone-700)" data-testid="margins-notes">
            {notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        ) : null}
      </ReportCard>
    </>
  );
}

function emphasis(row: PropertyRow, content: string) {
  return row.key === 'total' ? <b className="font-semibold">{content}</b> : content;
}

function monthNames(months: readonly string[], name: (day: string) => string): string {
  return months.length > 2 ? `${name(months[0])} – ${name(months[months.length - 1])}` : months.map(name).join(', ');
}
