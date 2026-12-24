import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { ReportOverviewAnswer, ReportPropertyRow, ReportWatch } from '@/api/report-suite-views.api';
import { cn } from '@/lib/utils';
import { shareParts } from './report-channel-names';
import { ReportChart } from './report-chart';
import { Kpi, KpiGrid, ReportCard, ReportTable, ShareBar, WatchList, type WatchItem } from './report-parts';
import { bucketLabels, inMonth, openDaysNote } from './report-periods';
import { percentChange, pointsChange, type SuiteFormat } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function OverviewView() {
  return <ReportSuiteLayout<ReportOverviewAnswer> view="overview">{(content) => <Overview {...content} />}</ReportSuiteLayout>;
}

/** The numbers that in Italian want «l'» before them: 1, 8, 11 and the eighties. */
const ELIDED = /^(1|8|11|8\d)$/;

function watchItems(watch: ReportWatch, format: SuiteFormat, locale: string, t: TFunction): WatchItem[] {
  const items: WatchItem[] = [];
  const { below, isolated, overdue } = watch;
  if (below) {
    const loss = Math.round(Math.abs(below.changePercent));
    const text = t('reportsSuite.watch.below.text', { count: below.propertiesBelow, on: format.onComparison });
    items.push({
      key: 'below',
      title: t('reportsSuite.watch.below.title', { name: below.name, percent: format.percent(loss / 100), context: ELIDED.test(String(loss)) ? 'elided' : undefined }),
      text: below.occupancyRate === null ? text : `${text} ${t('reportsSuite.watch.below.occupancy', { percent: format.percent(below.occupancyRate) })}`,
      linkLabel: t('reportsSuite.watch.below.link'),
      to: `/app/short-rent/properties/${below.id}/pricing`,
    });
  }
  if (isolated) {
    items.push({
      key: 'isolated',
      title: t('reportsSuite.watch.isolated.title', { count: isolated.nights, inMonth: inMonth(isolated.month, locale, t) }),
      text: t('reportsSuite.watch.isolated.text', { count: isolated.longestGap }),
      linkLabel: t('reportsSuite.watch.isolated.link'),
      to: `/app/short-rent/bookings/calendar?from=${isolated.month}`,
    });
  }
  if (overdue) {
    items.push({
      key: 'overdue',
      title: t('reportsSuite.watch.overdue.title', { amount: format.moneyExact(overdue.amount), days: overdue.days }),
      text: t('reportsSuite.watch.overdue.text', { count: overdue.bookings }),
      linkLabel: t('reportsSuite.watch.overdue.link'),
      to: '/app/short-rent/payments?chip=toCollect&rf=overdue',
    });
  }
  return items;
}

function Overview({ data, frame, format }: ReportViewContent<ReportOverviewAnswer>) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const { current, previous, agencyShare, previousAgencyShare, booked, byMonth, buckets, channels, directGrowth, properties, watch } = data.overview;
  const on = format.onComparison;
  const money = (value: number | null) => (value === null ? null : format.money(value));
  const days = `${format.day(frame.period.from)} – ${format.day(frame.period.to)}`;
  const parts = shareParts(channels, (share) => share.share, t);

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.overview')} wide>
        <Kpi
          label={t('reportsSuite.kpi.revenue')}
          value={format.money(current.revenue)}
          delta={{ value: percentChange(current.revenue, previous?.revenue), on }}
          note={frame.period.to > frame.today ? t('reportsSuite.overview.daysWithConfirmed', { days }) : days}
          testId="kpi-revenue"
        />
        <Kpi
          label={t('reportsSuite.kpi.occupancy')}
          value={current.occupancyRate === null ? null : format.percent(current.occupancyRate)}
          delta={{ value: pointsChange(current.occupancyRate, previous?.occupancyRate), unit: 'points', on }}
          note={t('reportsSuite.overview.nightsOf', { count: current.soldNights, sold: format.number(current.soldNights), available: format.number(current.availableNights) })}
          testId="kpi-occupancy"
        />
        <Kpi label={t('reportsSuite.kpi.adr')} value={money(current.adr)} delta={{ value: percentChange(current.adr, previous?.adr), on }} note={t('reportsSuite.kpi.adrNote')} testId="kpi-adr" />
        <Kpi label={t('reportsSuite.kpi.revPar')} value={money(current.revPar)} delta={{ value: percentChange(current.revPar, previous?.revPar), on }} note={t('reportsSuite.kpi.revParNote')} testId="kpi-revpar" />
        {agencyShare ? (
          <Kpi
            label={t('reportsSuite.kpi.agency')}
            value={money(agencyShare.amount)}
            delta={{ value: percentChange(agencyShare.amount, previousAgencyShare), on }}
            note={t('reportsSuite.kpi.agencyNote')}
            estimate={agencyShare.estimated && agencyShare.amount !== null}
            testId="kpi-agency"
          />
        ) : null}
        <Kpi
          label={t('reportsSuite.overview.booked', { months: `${format.month(booked.from)}–${format.month(booked.to)}` })}
          value={format.money(booked.revenue)}
          delta={{ value: percentChange(booked.revenue, booked.previous), on: t('reportsSuite.delta.onYearAgo') }}
          note={booked.previous === null ? undefined : t('reportsSuite.overview.sameDay')}
          estimate={booked.estimated}
          testId="kpi-booked"
        />
      </KpiGrid>

      <WatchList items={watchItems(watch, format, locale, t)} />

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportChart
          title={t(byMonth ? 'reportsSuite.overview.revenueByMonth' : 'reportsSuite.overview.revenueInPeriod')}
          description={openDaysNote(buckets, byMonth, locale, t)}
          kind="bars"
          points={buckets.map((bucket) => ({
            key: bucket.from,
            ...bucketLabels(bucket, byMonth, locale),
            current: bucket.revenue,
            previous: bucket.previousRevenue,
            open: bucket.daysLeft > 0,
          }))}
          currentName={format.currentName}
          previousName={format.comparisonName}
          text={format.money}
          axisText={(value) => format.number(value)}
          testId="chart-revenue"
        />
        <ReportCard title={t('reportsSuite.overview.sources')} description={t('reportsSuite.overview.sourcesNote')} testId="card-sources">
          {parts.length === 0 ? <p className="text-sm text-(--stone-700)">{t('reportsSuite.states.noRevenue')}</p> : <ShareBar parts={parts} text={(share) => format.percent(share)} />}
          {directGrowth && Math.round(directGrowth.points * 100) > 0 ? (
            <p className="mt-3.5 text-[13.5px] text-(--stone-700)">
              {t('reportsSuite.overview.directGrowth', { count: Math.round(directGrowth.points * 100) })}
              {directGrowth.commissionSaved === null ? '.' : t('reportsSuite.overview.commissionSaved', { amount: format.money(directGrowth.commissionSaved) })}
            </p>
          ) : null}
        </ReportCard>
      </div>

      <ReportCard title={t('reportsSuite.overview.properties')} description={otherCurrencyNote(frame.otherCurrency, t)} testId="card-properties">
        <PropertiesTable rows={properties} compared={frame.comparison !== null} format={format} />
      </ReportCard>
      {current.unpricedStays > 0 ? <p className="text-[13.5px] text-(--stone-700)">{t('reportsSuite.unpricedNote', { count: current.unpricedStays })}</p> : null}
    </>
  );
}

function otherCurrencyNote(others: ReportViewContent<ReportOverviewAnswer>['frame']['otherCurrency'], t: TFunction): string | undefined {
  if (others.length === 0) return undefined;
  const currencies = [...new Set(others.map((property) => property.currency))].join(', ');
  return others.length <= 3
    ? t('reportsSuite.overview.otherCurrencyNames', { count: others.length, names: others.map((property) => property.name).join(', '), currencies })
    : t('reportsSuite.overview.otherCurrencyCount', { count: others.length, currencies });
}

function PropertiesTable({ rows, compared, format }: { rows: readonly ReportPropertyRow[]; compared: boolean; format: SuiteFormat }) {
  const { t } = useTranslation();
  const orDash = (value: number | null, text: (value: number) => string) => (value === null ? '–' : text(value));
  return (
    <ReportTable
      caption={t('reportsSuite.overview.properties')}
      rows={rows}
      rowKey={(row) => row.id}
      columns={[
        { key: 'name', label: t('reportsSuite.columns.property'), cell: (row) => <b className="font-semibold">{row.name}</b> },
        { key: 'revenue', label: t('reportsSuite.columns.revenue'), number: true, cell: (row) => format.money(row.revenue) },
        ...(compared ? [{
          key: 'change',
          label: format.onComparison.charAt(0).toUpperCase() + format.onComparison.slice(1),
          number: true,
          cell: (row: ReportPropertyRow) => <Change value={percentChange(row.revenue, row.previousRevenue)} />,
        }] : []),
        { key: 'occupancy', label: t('reportsSuite.columns.occupancy'), number: true, cell: (row) => orDash(row.occupancyRate, (value) => format.percent(value)) },
        { key: 'adr', label: t('reportsSuite.kpi.adrNote'), number: true, cell: (row) => orDash(row.adr, format.money) },
        { key: 'revPar', label: t('reportsSuite.kpi.revParNote'), number: true, cell: (row) => orDash(row.revPar, format.money) },
        { key: 'stays', label: t('reportsSuite.columns.stays'), number: true, cell: (row) => format.number(row.stays) },
        { key: 'rating', label: t('reportsSuite.columns.rating'), number: true, cell: (row) => orDash(row.rating, (value) => format.number(value, 1)) },
      ]}
    />
  );
}

function Change({ value }: { value: number | null }) {
  const { i18n } = useTranslation();
  if (value === null) return <>–</>;
  const rounded = Math.round(value);
  return (
    <span className={cn('font-semibold', rounded > 0 && 'text-[#166534]', rounded < 0 && 'text-[#b4232a]')}>
      {new Intl.NumberFormat(i18n.language, { signDisplay: 'exceptZero' }).format(rounded)}%
    </span>
  );
}
