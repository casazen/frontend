import { useTranslation } from 'react-i18next';
import { formatStayDate } from '@/lib/stay-dates';
import type { FilingCount, OperationsAnswer } from '@/types/report-suite-money.types';
import { ReportChart } from './report-chart';
import { duration } from './report-duration';
import { BarList, Kpi, KpiGrid, ReportCard, ReportTable, type ReportTableColumn } from './report-parts';
import { percentChange, pointsChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

type SupplierRow = OperationsAnswer['view']['suppliers'][number];

export function OperationsView() {
  return <ReportSuiteLayout<OperationsAnswer> view="operations">{(content) => <OperationsContent {...content} />}</ReportSuiteLayout>;
}

function OperationsContent({ data: { view }, format }: ReportViewContent<OperationsAnswer>) {
  const { t, i18n } = useTranslation();
  const { total, previous } = view;
  const on = format.onComparison;

  const filing = (key: 'alloggiati' | 'istat' | 'touristTax', count: FilingCount, done: number) => ({
    key,
    label: t(`reportsSuiteMoney.operations.filings.${key}`),
    note: count.total === 0 ? t('reportsSuiteMoney.operations.filings.none') : t(`reportsSuiteMoney.operations.filings.${key}Count`, { count: count.total, done, total: count.total }),
    value: count.total === 0 ? 0 : done / count.total,
    text: count.total === 0 ? '–' : format.percent(done / count.total),
  });

  const columns: ReportTableColumn<SupplierRow>[] = [
    { key: 'supplier', label: t('reportsSuiteMoney.operations.suppliers.supplier'), cell: (row) => row.supplierName },
    { key: 'jobs', label: t('reportsSuiteMoney.operations.suppliers.jobs'), number: true, cell: (row) => format.number(row.jobs) },
    { key: 'onTime', label: t('reportsSuiteMoney.operations.suppliers.onTime'), number: true, cell: (row) => (row.onTimeRate === null ? '–' : format.percent(row.onTimeRate)) },
    { key: 'answer', label: t('reportsSuiteMoney.operations.suppliers.answer'), number: true, cell: (row) => (row.medianAnswerMinutes === null ? '–' : duration(row.medianAnswerMinutes, t)) },
    ...(view.amountsHidden ? [] : [{ key: 'cost', label: t('reportsSuiteMoney.operations.suppliers.cost'), number: true, cell: (row: SupplierRow) => (row.averageCost === null ? '–' : format.money(row.averageCost)) }]),
    { key: 'disputes', label: t('reportsSuiteMoney.operations.suppliers.disputes'), number: true, cell: (row) => format.number(row.disputes) },
  ];

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.operations')}>
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.cleaning')}
          value={total.cleaningOnTimeRate === null ? null : format.percent(total.cleaningOnTimeRate)}
          delta={{ value: pointsChange(total.cleaningOnTimeRate, previous?.cleaningOnTimeRate), unit: 'points', on }}
          note={t('reportsSuiteMoney.operations.kpi.cleaningNote')}
          testId="operations-cleaning"
        />
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.filings')}
          value={total.filingsOnTimeRate === null ? null : format.percent(total.filingsOnTimeRate)}
          delta={{ value: pointsChange(total.filingsOnTimeRate, previous?.filingsOnTimeRate), unit: 'points', on }}
          note={t('reportsSuiteMoney.operations.filings.alloggiati')}
        />
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.answer')}
          value={total.medianSupplierAnswerMinutes === null ? null : duration(total.medianSupplierAnswerMinutes, t)}
          delta={{ value: percentChange(total.medianSupplierAnswerMinutes, previous?.medianSupplierAnswerMinutes), better: 'down', on }}
          note={t('reportsSuiteMoney.operations.kpi.median')}
        />
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.disputes')}
          value={format.number(total.disputeCount)}
          delta={{ value: percentChange(total.disputeCount, previous?.disputeCount), better: 'down', on }}
          note={t('reportsSuiteMoney.operations.kpi.openDisputes', { count: view.openDisputes })}
        />
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.casazen')}
          value={format.number(total.doneByCasaZen)}
          delta={{ value: percentChange(total.doneByCasaZen, previous?.doneByCasaZen), on }}
          note={t('reportsSuiteMoney.operations.kpi.casazenNote')}
        />
        <Kpi
          label={t('reportsSuiteMoney.operations.kpi.team')}
          value={format.number(total.doneByTeam)}
          delta={{ value: percentChange(total.doneByTeam, previous?.doneByTeam), better: 'down', on }}
          note={t('reportsSuiteMoney.operations.kpi.teamNote')}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <ReportCard title={t('reportsSuiteMoney.operations.suppliers.title')} testId="operations-suppliers">
          {view.suppliers.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.operations.suppliers.empty')}</p>
          ) : (
            <ReportTable caption={t('reportsSuiteMoney.operations.suppliers.title')} columns={columns} rows={view.suppliers} rowKey={(row) => row.supplierId} />
          )}
        </ReportCard>
        <ReportCard title={t('reportsSuiteMoney.operations.filings.title')} testId="operations-filings">
          <BarList
            max={1}
            rows={[
              filing('alloggiati', view.alloggiati, view.alloggiati.onTime),
              filing('istat', view.istatMonths, view.istatMonths.done),
              filing('touristTax', view.touristTaxPeriods, view.touristTaxPeriods.done),
            ]}
          />
        </ReportCard>
      </div>

      <ReportChart
        title={t('reportsSuiteMoney.operations.byMonth.title')}
        description={t('reportsSuiteMoney.operations.byMonth.description')}
        kind="bars"
        points={view.doneByMonth.map((month) => ({
          key: month.month,
          label: format.month(month.month),
          name: formatStayDate(month.month, i18n.language, { month: 'long', year: 'numeric' }),
          current: month.byCasaZen,
          previous: month.byTeam,
        }))}
        currentName="CasaZen"
        previousName={t('reportsSuiteMoney.operations.byMonth.team')}
        text={(value) => format.number(value)}
        whole
        testId="operations-by-month"
      />
    </>
  );
}
