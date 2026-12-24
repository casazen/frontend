import { useTranslation } from 'react-i18next';
import { categoryLabel } from '@/features/messages/lib/review-model';
import type { GuestsAnswer } from '@/types/report-suite-money.types';
import { REPORT_COLORS } from './report-colors';
import { BarList, Kpi, KpiGrid, ReportCard, ReportTable } from './report-parts';
import { duration } from './report-duration';
import { percentChange, pointsChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function GuestsView() {
  return <ReportSuiteLayout<GuestsAnswer> view="guests">{(content) => <GuestsContent {...content} />}</ReportSuiteLayout>;
}

function GuestsContent({ data: { view }, format }: ReportViewContent<GuestsAnswer>) {
  const { t, i18n } = useTranslation();
  const { total, previous, unanswered } = view;
  const on = format.onComparison;
  const countries = new Intl.DisplayNames([i18n.language], { type: 'region' });
  const change = (rating: number, before: number | null) =>
    before === null ? '–' : new Intl.NumberFormat(i18n.language, { signDisplay: 'exceptZero', maximumFractionDigits: 1 }).format(rating - before);

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.guests')}>
        <Kpi
          label={t('reportsSuiteMoney.guests.kpi.rating')}
          value={total.averageRating === null ? null : format.number(total.averageRating, 1)}
          note={t('reportsSuiteMoney.guests.kpi.ratingNote', { count: total.reviewCount })}
          testId="guests-rating"
        />
        <Kpi
          label={t('reportsSuiteMoney.guests.kpi.reply')}
          value={total.medianReplyMinutes === null ? null : duration(total.medianReplyMinutes, t)}
          delta={{ value: percentChange(total.medianReplyMinutes, previous?.medianReplyMinutes), better: 'down', on }}
          note={t('reportsSuiteMoney.guests.kpi.replyNote')}
        />
        <Kpi
          label={t('reportsSuiteMoney.guests.kpi.online')}
          value={total.onlineCheckInRate === null ? null : format.percent(total.onlineCheckInRate)}
          delta={{ value: pointsChange(total.onlineCheckInRate, previous?.onlineCheckInRate), unit: 'points', on }}
          note={t('reportsSuiteMoney.guests.kpi.onlineNote')}
        />
        <Kpi
          label={t('reportsSuiteMoney.guests.kpi.returning')}
          estimate
          value={total.returningRate === null ? null : format.percent(total.returningRate)}
          delta={{ value: pointsChange(total.returningRate, previous?.returningRate), unit: 'points', on }}
          note={t('reportsSuiteMoney.guests.kpi.returningNote')}
        />
        <Kpi
          label={t('reportsSuiteMoney.guests.kpi.unanswered')}
          value={format.number(unanswered.count)}
          note={unanswered.count === 0 || unanswered.oldestDays === null ? undefined : t('reportsSuiteMoney.guests.kpi.oldest', { count: unanswered.oldestDays })}
        />
        {view.amountsHidden ? null : (
          <Kpi
            label={t('reportsSuiteMoney.guests.kpi.extras')}
            value={total.extrasSold === null ? null : format.money(total.extrasSold)}
            delta={{ value: percentChange(total.extrasSold, previous?.extrasSold), on }}
            note={t('reportsSuiteMoney.guests.kpi.extrasNote')}
          />
        )}
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title={t('reportsSuiteMoney.guests.byProperty')} testId="guests-by-property">
          {view.ratings.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.guests.noRatings')}</p>
          ) : (
            <BarList
              max={5}
              rows={view.ratings.map((row) => ({
                key: row.propertyId,
                label: row.propertyName,
                note: t('reportsSuiteMoney.guests.reviews', { count: row.reviewCount }),
                value: row.rating,
                text: format.number(row.rating, 1),
              }))}
            />
          )}
        </ReportCard>
        <ReportCard title={t('reportsSuiteMoney.guests.origins.title')} description={t('reportsSuiteMoney.guests.origins.description')} testId="guests-origins">
          {view.origins.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.guests.origins.empty')}</p>
          ) : (
            <BarList
              rows={view.origins.map((row) => ({
                key: row.countryCode ?? 'others',
                label: row.countryCode ? countries.of(row.countryCode) ?? row.countryCode : t('reportsSuiteMoney.guests.origins.others'),
                value: row.share,
                text: format.percent(row.share),
                color: row.countryCode ? undefined : REPORT_COLORS.previous,
              }))}
            />
          )}
        </ReportCard>
      </div>

      <ReportCard title={t('reportsSuiteMoney.guests.categories.title')} description={t('reportsSuiteMoney.guests.categories.description')} testId="guests-categories">
        {view.categories.length === 0 ? (
          <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.guests.categories.empty')}</p>
        ) : (
          <ReportTable
            caption={t('reportsSuiteMoney.guests.categories.title')}
            rows={view.categories}
            rowKey={(row) => row.category}
            columns={[
              { key: 'category', label: t('reportsSuiteMoney.guests.categories.category'), cell: (row) => categoryLabel(row.category, t) },
              { key: 'rating', label: t('reportsSuiteMoney.guests.categories.rating'), number: true, cell: (row) => format.number(row.rating, 1) },
              ...(format.comparisonName ? [{ key: 'change', label: t('reportsSuiteMoney.columns.change'), number: true, cell: (row: GuestsAnswer['view']['categories'][number]) => change(row.rating, row.previous) }] : []),
              { key: 'best', label: t('reportsSuiteMoney.guests.categories.best'), cell: (row) => row.bestProperty ?? '–' },
              { key: 'worst', label: t('reportsSuiteMoney.guests.categories.worst'), cell: (row) => row.worstProperty ?? '–' },
            ]}
          />
        )}
      </ReportCard>
    </>
  );
}
