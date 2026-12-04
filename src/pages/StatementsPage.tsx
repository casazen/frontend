import { useTranslation } from 'react-i18next';
import { useState, useMemo } from 'react';
import { AlertCircle, Building2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { AgencyAccessRefused, AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { StaleReadNotice } from '@/components/finance/stale-read-notice';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { StatementDetail } from '@/components/statements/StatementDetail';
import { Monogram } from '@/components/shared/monogram';
import { useExactMoney } from '@/hooks/use-exact-money';
import { getHttpStatus } from '@/lib/api-errors';
import { useStatements } from '@/queries/statements';
import type { StatementStatus } from '@/types';

export function StatementsPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="statements-page" title={t('statement.title')} description={t('statement.description')} loadingLabel={t('statement.loading')}>
      <StatementsBody />
    </AgencyFinanceGate>
  );
}

function StatementsBody() {
  const { t } = useTranslation();
  const money = useExactMoney();
  const [statusFilter, setStatusFilter] = useState<StatementStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: statements, isPending, error, isError, refetch } = useStatements();

  const filteredStatements = useMemo(() => {
    if (!statements) return [];

    if (statusFilter === 'all') return statements;

    return statements.filter((s) => s.status === statusFilter);
  }, [statements, statusFilter]);

  const header = <PageHeader title={t('statement.title')} description={t('statement.description')} crumbs="auto" />;
  const stale = isError && statements !== undefined && statements !== null;

  if (isPending) {
    return (
      <div className="space-y-6" data-testid="statements-page">
        {header}
        <SkeletonCard lines={4} label={t('statement.loading')} />
      </div>
    );
  }

  // A 404 is «not found» whatever the cache still holds (a failed read keeps the old data): the page says so instead of drawing the old list.
  if (isError && (!statements || getHttpStatus(error) === 404)) {
    return (
      <div className="space-y-6" data-testid="statements-page">
        {header}
        <ErrorState
          title={getHttpStatus(error) === 404 ? t('statement.notFound') : t('statement.loadError')}
          error={getHttpStatus(error) === 404 ? undefined : error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  // The server refuses the list (a 403 the read accepts, so that the app stays here): the access is not there, and nothing of the page is offered.
  if (statements === null) {
    return (
      <div className="space-y-6" data-testid="statements-page">
        {header}
        <AgencyAccessRefused />
      </div>
    );
  }

  if (selectedId) {
    const selected = statements?.find((statement) => statement.id === selectedId);
    if (selected) {
      return (
        <div className="space-y-6">
          {stale && <StaleReadNotice onRetry={() => void refetch()} />}
          <StatementDetail statement={selected} onBack={() => setSelectedId(null)} />
        </div>
      );
    }
    return (
      <div className="space-y-6" data-testid="statements-page">
        {header}
        <Alert variant="warning" title={t('statement.notFound')} action={<Button size="sm" variant="outline" onClick={() => setSelectedId(null)}>{t('shared.back')}</Button>}>
          {t('statement.notFoundHint')}
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="statements-page">
      {header}
      {stale && <StaleReadNotice onRetry={() => void refetch()} />}

      <div className="flex flex-wrap items-end gap-4 rounded-2xl border bg-card p-4">
        <div className="w-full sm:w-64">
          <label htmlFor="status-filter" className="text-sm font-medium mb-2 block">
            {t('statement.filter.status')}
          </label>
          <Select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatementStatus | 'all')}
          >
            <option value="all">{t('statement.filter.allStatuses')}</option>
            <option value="Draft">{t('statement.status.draft')}</option>
            <option value="Approved">{t('statement.status.approved')}</option>
            <option value="Published">{t('statement.status.published')}</option>
          </Select>
        </div>
      </div>

      {filteredStatements.length === 0 ? (
        <Alert variant="info" title={t('statement.emptyTitle')} icon={AlertCircle}>
          {statements && statements.length > 0
            ? t('statement.emptyFiltered')
            : t('statement.emptyList')}
        </Alert>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2" data-testid="statements-list">
          {filteredStatements.map((statement) => (
            <div
              key={statement.id}
              data-testid={`statement-row-${statement.id}`}
              className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-col gap-4">
                <div className="flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Building2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <h3 className="min-w-0 break-words text-lg font-semibold">
                      {statement.propertyName}
                    </h3>
                    <span
                      className={`px-2 py-1 text-xs font-medium rounded-full ${
                        statement.status === 'Draft'
                          ? 'bg-muted text-muted-foreground'
                          : statement.status === 'Approved'
                            ? 'bg-primary/10 text-primary'
                            : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {t(`statement.status.${statement.status.toLowerCase()}`)}
                    </span>
                  </div>
                  <p className="mb-2 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                    <Monogram name={statement.ownerName} className="size-6 rounded-full text-[0.6rem]" />
                    <span className="min-w-0 break-words">{statement.ownerName}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3 text-sm tabular-nums">
                    <div>
                      <span className="block text-xs text-muted-foreground">{t('statement.period')}:</span>{' '}
                      <span className="font-medium">
                        {statement.month}/{statement.year}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-muted-foreground">{t('statement.revenue')}:</span>{' '}
                      <span className="font-medium">
                        {money(statement.totalRevenue, statement.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-muted-foreground">{t('statement.commission')}:</span>{' '}
                      <span className="font-medium">
                        {money(statement.commission, statement.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-muted-foreground">{t('statement.netPayable')}:</span>{' '}
                      <span className="font-medium">
                        {money(statement.netPayable, statement.currency)}
                      </span>
                    </div>
                  </div>
                </div>
                <Button
                  className="self-end"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedId(statement.id)}
                >
                  {t('statement.viewDetails')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
