import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Alert } from '@/components/ui/alert';
import { hasProblem, PERIOD_INVALID } from '@/features/owner-accounting/monthly-statement/monthly-statement-model';
import { MonthSwitcher } from '@/features/owner-accounting/monthly-statement/statement-controls';
import { OwnerMonthlyStatementView } from '@/features/owner-accounting/monthly-statement/statement-view';
import { defaultPeriod, parsePeriod, periodParam } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { todayInRome } from '@/lib/stay-dates';
import { useOwnerMonthlyStatements } from '@/queries/ownerPortal';
import { OwnerBreadcrumb } from './owner-breadcrumb';
import { useOwnerMonthlyStatementOpen } from './owner-portal-layout-model';
import { ownerPortalPaths } from './paths';
import { PortalLoading, PortalPageHeading, PortalReadProblem } from './portal-parts';

export function OwnerMonthlyStatementPage() {
  const open = useOwnerMonthlyStatementOpen();
  if (!open) return <Navigate to={ownerPortalPaths.accounting} replace />;
  return <OwnerMonthlyStatementBody />;
}

function OwnerMonthlyStatementBody() {
  const { t } = useTranslation();
  const { month } = useOwnerFormat();
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('mese'), defaultPeriod(todayInRome()));
  const statements = useOwnerMonthlyStatements(periodParam(period), true);
  const monthName = month(period.year, period.month);
  const list = statements.data?.statements ?? [];
  const severalAgencies = list.length > 1;

  let content;
  if (statements.isPending) {
    content = <PortalLoading label={t('ownerMonthly.portal.loading')} />;
  } else if (statements.isError && hasProblem(statements.error, PERIOD_INVALID)) {
    content = <Alert variant="danger" role="alert" data-testid="owner-monthly-period-invalid">{t('apiErrors.codes.ownerPeriodInvalid')}</Alert>;
  } else if (statements.isError) {
    content = <PortalReadProblem error={statements.error} failedTitle={t('ownerMonthly.portal.loadError')} onRetry={() => void statements.refetch()} testId="owner-monthly-error" />;
  } else if (list.length === 0) {
    content = (
      <div data-testid="owner-monthly-empty">
        <EmptyState icon={FileSpreadsheet} title={t('ownerMonthly.portal.empty', { month: monthName })} description={t('ownerMonthly.portal.emptyHint')} />
      </div>
    );
  } else {
    content = (
      <div className="space-y-8">
        {list.map((entry) => (
          <section key={entry.agencyId} className="space-y-3" aria-label={entry.agencyName || undefined}>
            {severalAgencies || entry.agencyName ? <p className="text-sm text-muted-foreground" data-testid="owner-monthly-agency">{t('ownerMonthly.portal.agency', { name: entry.agencyName })}</p> : null}
            <OwnerMonthlyStatementView statement={entry.statement} audience="owner" />
          </section>
        ))}
        <p className="text-sm text-muted-foreground">{t('ownerMonthly.portal.questions')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="owner-monthly-statement-page">
      <OwnerBreadcrumb items={[{ label: t('ownerPortal.shell.nav.statements'), to: ownerPortalPaths.accounting }, { label: monthName }]} />
      <PortalPageHeading icon={FileSpreadsheet} title={t('ownerMonthly.portal.title', { month: monthName })} description={t('ownerMonthly.portal.description')} />
      <MonthSwitcher period={period} onChange={(next) => setParams({ mese: periodParam(next) }, { replace: true })} />
      <p className="text-sm text-muted-foreground">{t('ownerMonthly.portal.privacy')}</p>
      {content}
    </div>
  );
}
