import { useTranslation } from 'react-i18next';
import type { ReportRevenueAnswer, ReportWeekPart } from '@/api/report-suite-views.api';
import { ReportChart } from './report-chart';
import { BarList, Kpi, KpiGrid, ReportCard, ReportTable } from './report-parts';
import { bucketLabels } from './report-periods';
import { percentChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function RevenueView() {
  return <ReportSuiteLayout<ReportRevenueAnswer> view="revenue">{(content) => <Revenue {...content} />}</ReportSuiteLayout>;
}

function Revenue({ data, format }: ReportViewContent<ReportRevenueAnswer>) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const { current, previous, averages, previousAverages, lost, previousLost, byMonth, buckets, properties, booked, weekend, weekdays, pickup } = data.revenue;
  const on = format.onComparison;
  const nights = (value: number) => t('reportsSuite.revenue.nights', { count: value, value: format.number(value, 1) });
  const beforeNights = previousAverages?.stayNights ?? null;
  const bookedBefore = booked.some((month) => month.previous !== null);
  const bookedNote = t(bookedBefore ? 'reportsSuite.revenue.bookedNote' : 'reportsSuite.revenue.bookedNoteAlone');

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.revenue')}>
        <Kpi label={t('reportsSuite.kpi.revenue')} value={format.money(current.revenue)} delta={{ value: percentChange(current.revenue, previous?.revenue), on }} note={t('reportsSuite.revenue.revenueNote')} testId="kpi-revenue" />
        <Kpi
          label={t('reportsSuite.revenue.stayValue')}
          value={averages.stayValue === null ? null : format.money(averages.stayValue)}
          delta={{ value: percentChange(averages.stayValue, previousAverages?.stayValue), on }}
          note={t('reportsSuite.revenue.staysCount', { count: current.stays, value: format.number(current.stays) })}
          testId="kpi-stay-value"
        />
        <Kpi
          label={t('reportsSuite.revenue.stayNights')}
          value={averages.stayNights === null ? null : nights(averages.stayNights)}
          delta={{ value: percentChange(averages.stayNights, beforeNights), on }}
          note={beforeNights === null ? undefined : t('reportsSuite.revenue.was', { value: format.number(beforeNights, 1) })}
          testId="kpi-stay-nights"
        />
        <Kpi
          label={t('reportsSuite.revenue.lead')}
          estimate={averages.leadDays !== null}
          value={averages.leadDays === null ? null : t('reportsSuite.revenue.days', { count: averages.leadDays })}
          delta={{ value: percentChange(averages.leadDays, previousAverages?.leadDays), on }}
          note={t('reportsSuite.revenue.leadNote')}
          testId="kpi-lead"
        />
        <Kpi
          label={t('reportsSuite.revenue.lost')}
          value={format.money(lost.revenue)}
          delta={{ value: percentChange(lost.revenue, previousLost?.revenue), better: 'down', on }}
          note={t('reportsSuite.revenue.lostNote', { count: lost.stays })}
          testId="kpi-lost"
        />
        <Kpi label={t('reportsSuite.revenue.unpriced')} value={format.number(current.unpricedStays)} note={t('reportsSuite.revenue.unpricedNote')} testId="kpi-unpriced" />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportChart
          title={t('reportsSuite.kpi.adr')}
          description={t('reportsSuite.revenue.adrIn', { currency: data.frame.currency })}
          kind="lines"
          points={buckets.map((bucket) => ({ key: bucket.from, ...bucketLabels(bucket, byMonth, locale), current: bucket.adr, previous: bucket.previousAdr }))}
          currentName={format.currentName}
          previousName={format.comparisonName}
          text={format.money}
          testId="chart-adr"
        />
        <ReportCard title={t('reportsSuite.revenue.byProperty')} testId="card-by-property">
          <BarList rows={properties.map((property) => ({ key: property.id, label: property.name, value: property.revenue, text: format.money(property.revenue) }))} />
        </ReportCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportChart
          title={t('reportsSuite.revenue.booked')}
          description={booked.some((month) => month.estimated) ? `${bookedNote} ${t('reportsSuite.revenue.importedEstimate')}` : bookedNote}
          kind="bars"
          points={booked.map((month) => ({ key: month.from, ...bucketLabels(month, true, locale), current: month.revenue, previous: month.previous }))}
          currentName={t('reportsSuite.revenue.bookedNow')}
          previousName={bookedBefore ? t('reportsSuite.revenue.bookedBefore') : ''}
          text={format.money}
          axisText={(value) => format.number(value)}
          testId="chart-booked"
        />
        <WeekCard weekend={weekend} weekdays={weekdays} format={format} />
      </div>

      <ReportCard title={t('reportsSuite.revenue.pickup')} description={pickup.estimated ? t('reportsSuite.revenue.importedEstimate') : undefined} testId="card-pickup">
        {pickup.rows.length === 0 ? (
          <p className="text-sm text-(--stone-700)">{t('reportsSuite.revenue.pickupEmpty')}</p>
        ) : (
          <ReportTable
            caption={t('reportsSuite.revenue.pickup')}
            rows={pickup.rows}
            rowKey={(row) => row.id}
            columns={[
              { key: 'name', label: t('reportsSuite.columns.property'), cell: (row) => <b className="font-semibold">{row.name}</b> },
              { key: 'newNights', label: t('reportsSuite.columns.newNights'), number: true, cell: (row) => format.number(row.newNights) },
              { key: 'newRevenue', label: t('reportsSuite.columns.newRevenue'), number: true, cell: (row) => format.money(row.newRevenue) },
              { key: 'lostNights', label: t('reportsSuite.columns.lostNights'), number: true, cell: (row) => format.number(row.lostNights) },
              { key: 'lostRevenue', label: t('reportsSuite.columns.lostRevenue'), number: true, cell: (row) => format.money(row.lostRevenue) },
              { key: 'balance', label: t('reportsSuite.columns.balance'), number: true, cell: (row) => format.signedMoney(row.balance) },
            ]}
          />
        )}
      </ReportCard>
    </>
  );
}

function WeekCard({ weekend, weekdays, format }: { weekend: ReportWeekPart; weekdays: ReportWeekPart; format: ReportViewContent<ReportRevenueAnswer>['format'] }) {
  const { t } = useTranslation();
  const parts = [{ key: 'weekend', part: weekend }, { key: 'weekdays', part: weekdays }] as const;
  const emptier = weekend.occupancyRate !== null && weekdays.occupancyRate !== null && weekend.occupancyRate !== weekdays.occupancyRate
    ? parts[weekend.occupancyRate < weekdays.occupancyRate ? 0 : 1]
    : null;
  return (
    <ReportCard title={t('reportsSuite.revenue.week')} testId="card-week">
      <BarList
        rows={parts.map(({ key, part }) => ({
          key,
          label: t(`reportsSuite.revenue.${key}`),
          note: part.occupancyRate === null ? undefined : t('reportsSuite.revenue.weekOccupancy', { percent: format.percent(part.occupancyRate) }),
          value: part.adr ?? 0,
          text: part.adr === null ? '–' : format.money(part.adr),
        }))}
      />
      {emptier && emptier.part.pointValue !== null ? (
        <p className="mt-3.5 text-[13.5px] text-(--stone-700)">{t(`reportsSuite.revenue.room.${emptier.key}`, { amount: format.money(emptier.part.pointValue) })}</p>
      ) : null}
    </ReportCard>
  );
}
