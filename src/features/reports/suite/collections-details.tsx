import { useTranslation } from 'react-i18next';
import type { ReportPeriod } from '@/api/reports.api';
import { CollectionsBreakdown } from '@/features/reports/collections/collections-breakdown';
import { CreditsSection } from '@/features/reports/collections/credits-section';
import { reportView } from '@/features/reports/money-reports/money-model';
import { ReportNotReady } from '@/features/reports/money-reports/report-not-ready';
import { useCollectionsReport } from '@/queries/use-report-collections';

/** Day by day, by channel, and what reached the account: the report of before, which takes one property or all of them. */
export function CollectionsDetails({ days, propertyIds, currency }: { days: ReportPeriod; propertyIds: readonly string[]; currency: string }) {
  const { t } = useTranslation();
  const query = useCollectionsReport(days, propertyIds.length === 1 ? propertyIds[0] : '', true, currency);
  const answer = reportView(query);
  if (answer.kind !== 'ready') {
    return <ReportNotReady view={answer} errorTitle={t('reports.collections.error')} onRetry={() => void query.refetch()} testId="collections-details-state" />;
  }
  return (
    <>
      {propertyIds.length > 1 ? <p className="text-[13px] text-(--stone-700)">{t('reportsSuiteMoney.files.everyProperty')}</p> : null}
      <CollectionsBreakdown report={answer.data} />
      <CreditsSection credits={answer.data.credits} />
    </>
  );
}
