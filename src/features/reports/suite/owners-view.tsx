import { useTranslation } from 'react-i18next';
import { formatStayDate } from '@/lib/stay-dates';
import type { OwnersAnswer } from '@/types/report-suite-money.types';
import { Delta, Kpi, KpiGrid, ReportCard, ReportTable, type ReportTableColumn } from './report-parts';
import { percentChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

type OwnerRow = OwnersAnswer['view']['rows'][number];

export function OwnersView() {
  return <ReportSuiteLayout<OwnersAnswer> view="owners">{(content) => <OwnersContent {...content} />}</ReportSuiteLayout>;
}

function OwnersContent({ data: { view }, format }: ReportViewContent<OwnersAnswer>) {
  const { t, i18n } = useTranslation();
  const { total, previous, statements, months, expiring } = view;
  const on = format.onComparison;
  const forecast = months !== null && months.open.length > 0;
  const nameOf = (name: string | null) => name ?? t('reportsSuiteMoney.owners.anonymized');
  const next = expiring[0];

  const columns: ReportTableColumn<OwnerRow>[] = [
    { key: 'owner', label: t('reportsSuiteMoney.owners.columns.owner'), cell: (row) => nameOf(row.ownerName) },
    { key: 'properties', label: t('reportsSuiteMoney.owners.columns.properties'), number: true, cell: (row) => format.number(row.propertyCount) },
    { key: 'revenue', label: t('reportsSuiteMoney.columns.revenue'), number: true, cell: (row) => format.money(row.revenue) },
    { key: 'due', label: t('reportsSuiteMoney.owners.columns.due'), number: true, cell: (row) => format.money(row.due) },
    { key: 'perMonth', label: t('reportsSuiteMoney.owners.columns.perMonth'), number: true, cell: (row) => format.money(row.duePerMonth) },
    ...(format.comparisonName ? [{
      key: 'change', label: t('reportsSuiteMoney.columns.change'), number: true,
      cell: (row: OwnerRow) => {
        const change = percentChange(row.due, row.previousDue);
        return change === null ? '–' : <Delta value={change} />;
      },
    }] : []),
  ];

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.owners')}>
        <Kpi
          label={t('reportsSuiteMoney.owners.kpi.due')}
          value={format.money(total.due)}
          estimate={forecast}
          delta={{ value: percentChange(total.due, previous?.due), on }}
          note={total.dueShare === null ? undefined : t('reportsSuiteMoney.ofRevenue', { share: format.percent(total.dueShare) })}
          testId="owners-due"
        />
        <Kpi
          label={t('reportsSuiteMoney.owners.kpi.toTransfer')}
          value={format.money(view.toTransfer)}
          note={t('reportsSuiteMoney.owners.kpi.toTransferNote', { count: view.toTransferCount })}
        />
        <Kpi
          label={t('reportsSuiteMoney.owners.kpi.statements')}
          value={t('reportsSuiteMoney.outOf', { done: statements.sent, total: statements.expected })}
          note={forecast ? t('reportsSuiteMoney.owners.kpi.openMonths', { count: months.open.length }) : undefined}
        />
        <Kpi label={t('reportsSuiteMoney.owners.kpi.owners')} value={format.number(total.ownerCount)} note={t('reportsSuiteMoney.owners.kpi.properties', { count: total.propertyCount })} />
        <Kpi
          label={t('reportsSuiteMoney.owners.kpi.ownNights')}
          value={format.number(total.ownNights)}
          delta={{ value: percentChange(total.ownNights, previous?.ownNights), better: 'down', on }}
          note={total.ownNightsValue === null ? undefined : t('reportsSuiteMoney.owners.kpi.ownNightsValue', { amount: format.money(total.ownNightsValue) })}
        />
        <Kpi
          label={t('reportsSuiteMoney.owners.kpi.expiring')}
          value={format.number(expiring.length)}
          note={next ? `${nameOf(next.ownerName)}, ${formatStayDate(next.validTo, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })}` : t('reportsSuiteMoney.owners.kpi.expiringNone')}
        />
      </KpiGrid>

      <ReportCard title={t('reportsSuiteMoney.owners.title')} description={t('reportsSuiteMoney.owners.description')} testId="owners-table">
        {view.rows.length === 0 ? (
          <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.owners.empty')}</p>
        ) : (
          <ReportTable caption={t('reportsSuiteMoney.owners.title')} columns={columns} rows={view.rows} rowKey={(row) => row.ownerId} />
        )}
      </ReportCard>
    </>
  );
}
