import { useTranslation } from 'react-i18next';
import type { ReportOccupancyAnswer } from '@/api/report-suite-views.api';
import { ReportChart } from './report-chart';
import { ReportNightsGrid } from './report-nights-grid';
import { BarList, Kpi, KpiGrid, ReportCard } from './report-parts';
import { bucketLabels, inMonth } from './report-periods';
import { pointsChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function OccupancyView() {
  return <ReportSuiteLayout<ReportOccupancyAnswer> view="occupancy">{(content) => <Occupancy {...content} />}</ReportSuiteLayout>;
}

function Occupancy({ data, format }: ReportViewContent<ReportOccupancyAnswer>) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const { current, previous, nextMonth, fullest, emptiest, byMonth, buckets, lengths } = data.occupancy;
  const month = inMonth(nextMonth.month, locale, t);
  const space = t('reportsSuite.occupancy.space', { inMonth: month });
  const stays = lengths.reduce((sum, length) => sum + length.stays, 0);

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.occupancy')}>
        <Kpi
          label={t('reportsSuite.kpi.occupancy')}
          value={current.occupancyRate === null ? null : format.percent(current.occupancyRate)}
          delta={{ value: pointsChange(current.occupancyRate, previous?.occupancyRate), unit: 'points', on: format.onComparison }}
          note={t('reportsSuite.occupancy.sold', { count: current.soldNights, value: format.number(current.soldNights) })}
          testId="kpi-occupancy"
        />
        <Kpi label={t('reportsSuite.occupancy.free', { inMonth: month })} value={format.number(nextMonth.free)} note={t('reportsSuite.occupancy.freeOf', { value: format.number(nextMonth.nights) })} testId="kpi-free" />
        <Kpi
          label={t('reportsSuite.occupancy.isolated', { inMonth: month })}
          value={format.number(nextMonth.isolated)}
          note={nextMonth.isolated > 0 ? <><b className="block font-semibold text-[#b4232a]">{t('reportsSuite.occupancy.toUnlock')}</b>{t('reportsSuite.occupancy.gaps', { count: nextMonth.longestGap })}</> : t('reportsSuite.occupancy.noGaps')}
          testId="kpi-isolated"
        />
        <Kpi label={t('reportsSuite.occupancy.closed', { inMonth: month })} value={format.number(nextMonth.closed)} note={t('reportsSuite.occupancy.closedNote')} testId="kpi-closed" />
        {fullest ? <Kpi label={t('reportsSuite.occupancy.fullest')} value={format.percent(fullest.occupancyRate)} note={fullest.name} testId="kpi-fullest" /> : null}
        {emptiest ? <Kpi label={t('reportsSuite.occupancy.emptiest')} value={format.percent(emptiest.occupancyRate)} note={emptiest.name} testId="kpi-emptiest" /> : null}
      </KpiGrid>

      <ReportCard title={space} description={t('reportsSuite.occupancy.spaceNote')} testId="card-nights">
        {nextMonth.rows.length === 0 ? <p className="text-sm text-(--stone-700)">{t('reportsSuite.occupancy.noSpace')}</p> : <ReportNightsGrid caption={space} month={nextMonth} />}
      </ReportCard>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportChart
          title={t(byMonth ? 'reportsSuite.occupancy.byMonth' : 'reportsSuite.occupancy.inPeriod')}
          kind="lines"
          points={buckets.map((bucket) => ({ key: bucket.from, ...bucketLabels(bucket, byMonth, locale), current: bucket.occupancyRate, previous: bucket.previousOccupancyRate }))}
          currentName={format.currentName}
          previousName={format.comparisonName}
          text={(value) => format.percent(value)}
          max={1}
          testId="chart-occupancy"
        />
        <ReportCard title={t('reportsSuite.occupancy.lengths')} testId="card-lengths">
          {stays === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuite.states.noStays')}</p>
          ) : (
            <BarList
              rows={lengths.map((length) => ({
                key: String(length.from),
                label: length.to === null ? t('reportsSuite.occupancy.lengthMore', { from: length.from }) : t('reportsSuite.occupancy.length', { from: length.from, to: length.to }),
                value: length.stays,
                text: format.percent(length.stays / stays),
              }))}
            />
          )}
        </ReportCard>
      </div>
    </>
  );
}
