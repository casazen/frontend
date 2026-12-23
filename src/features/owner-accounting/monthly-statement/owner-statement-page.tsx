import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileSpreadsheet, UserRound } from 'lucide-react';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { FilterRow } from '@/components/shared/filter-row';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';
import { todayInRome } from '@/lib/stay-dates';
import { useOwnerMonthlyStatement } from '@/queries/use-owner-monthly-statement';
import { OwnerAccountingError } from '../components/owner-accounting-error';
import { defaultPeriod, parsePeriod, periodParam, type Period } from '../owner-accounting-model';
import { closeOwnerPath, hasProblem, PERIOD_INVALID } from './monthly-statement-model';
import { MonthSwitcher, OwnerFilter } from './statement-controls';
import { OwnerMonthlyStatementView } from './statement-view';

export function OwnerStatementPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate
      testId="owner-statement-page"
      title={t('ownerMonthly.statement.title')}
      description={t('ownerMonthly.statement.description')}
      loadingLabel={t('ownerMonthly.statement.loading')}
    >
      <OwnerStatementBody />
    </AgencyFinanceGate>
  );
}

function OwnerStatementBody() {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('period'), defaultPeriod(todayInRome()));
  const ownerId = params.get('owner') ?? '';
  const statement = useOwnerMonthlyStatement(ownerId || undefined, periodParam(period));

  const update = (next: { period?: Period; owner?: string }) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      copy.set('period', periodParam(next.period ?? period));
      const owner = next.owner ?? ownerId;
      if (owner) copy.set('owner', owner);
      else copy.delete('owner');
      return copy;
    }, { replace: true });

  let content;
  if (!ownerId) {
    content = (
      <div data-testid="owner-statement-choose">
        <EmptyState icon={UserRound} title={t('ownerMonthly.statement.chooseTitle')} description={t('ownerMonthly.statement.chooseHint')} />
      </div>
    );
  } else if (statement.isPending) {
    content = <SkeletonCard lines={4} label={t('ownerMonthly.statement.loading')} />;
  } else if (statement.isError && hasProblem(statement.error, PERIOD_INVALID)) {
    content = <Alert variant="danger" role="alert" data-testid="owner-statement-period-invalid">{t('apiErrors.codes.ownerPeriodInvalid')}</Alert>;
  } else if (statement.isError) {
    content = <OwnerAccountingError error={statement.error} title={t('ownerMonthly.statement.loadError')} onRetry={() => void statement.refetch()} />;
  } else {
    content = <OwnerMonthlyStatementView statement={statement.data} audience="agency" />;
  }

  return (
    <div className="space-y-4" data-testid="owner-statement-page">
      <PageHeader
        title={t('ownerMonthly.statement.title')}
        description={t('ownerMonthly.statement.description')}
        icon={FileSpreadsheet}
        crumbs="auto"
        action={
          ownerId ? (
            <Button asChild variant="outline" className="min-h-11 sm:min-h-10">
              <Link to={pathOf(closeOwnerPath(ownerId, period.year, period.month))} data-testid="owner-statement-open-close">
                {t('ownerMonthly.statement.openClose')}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
          ) : undefined
        }
      />
      <FilterRow
        testId="owner-statement-filters"
        label={t('listView.filters.title')}
        start={<OwnerFilter bare value={ownerId} onChange={(owner) => update({ owner })} allowAll={false} />}
        end={<MonthSwitcher bare period={period} onChange={(next) => update({ period: next })} />}
      />
      {content}
    </div>
  );
}
