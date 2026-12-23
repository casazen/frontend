import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { CinComplianceTable } from './components/cin-compliance-table';
import { useCinCompliance, useCinStatusCounts } from '@/queries/use-admin';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useStaffAccess } from './use-staff-access';

const PAGE_SIZE = 20;

type CinStatusFilter = '' | 'valid' | 'missing' | 'invalid';

export function AdminCinPage() {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const { flags } = useFeatureFlags();
  const counts = useCinStatusCounts(flags.staffConsole);
  const [params, setParams] = useSearchParams();
  const filter = params.get('cinStatus');
  const cinStatus: CinStatusFilter = filter === 'valid' || filter === 'missing' || filter === 'invalid' ? filter : '';
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= Math.floor(2_147_483_647 / PAGE_SIZE) ? rawPage : 1;

  function showPage(value: number, status = cinStatus) {
    const next = new URLSearchParams(params);
    if (status) next.set('cinStatus', status);
    else next.delete('cinStatus');
    if (value > 1) next.set('page', String(value));
    else next.delete('page');
    setParams(next);
  }

  const { data, isLoading, isError, refetch } = useCinCompliance(
    page,
    PAGE_SIZE,
    cinStatus || undefined,
  );

  const totalPages = data ? Math.max(1, Math.ceil(data.totalCount / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.cin.title')} description={t('admin.cin.description')} />

      <FilterRow
        label={t('admin.cin.filters')}
        pillsLabel={t('admin.cin.filters')}
        pillsTestId="cin-status-pills"
        pills={(['', 'valid', 'missing', 'invalid'] as const).map((status) => (
          <FilterPill key={status || 'all'} aria-pressed={cinStatus === status} count={flags.staffConsole ? counts[status || 'all'] : undefined} onClick={() => showPage(1, status)} data-testid={`cin-status-${status || 'all'}`}>
            {t(status ? `admin.cin.filter.${status}` : 'admin.cin.filter.allStatuses')}
          </FilterPill>
        ))}
      />
      {isError ? (
        <div className="space-y-3 py-8 text-center">
          <p className="text-destructive">{t('admin.cin.loadError')}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {t('admin.cin.retry')}
          </Button>
        </div>
      ) : (
        <>
          <CinComplianceTable items={data?.items ?? []} isLoading={isLoading} />
          {data && <p role="status" className="text-sm tabular-nums text-muted-foreground">{t('admin.staff.records')} · {data.totalCount}</p>}
          {data && (page > 1 || data.totalCount > PAGE_SIZE) && (
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>
                {t('admin.cin.pagination', { page, totalPages, totalCount: data.totalCount })}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => showPage(Math.min(page - 1, Math.max(totalPages, 1)))}
                >
                  {t('admin.cin.previous')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => showPage(page + 1)}
                >
                  {t('admin.cin.next')}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {allowed('/app/admin/settings') && (
        <p className="text-sm text-muted-foreground">
          {t('admin.cin.referenceTables')}{' '}
          <Link to="/app/admin/settings" className="font-medium text-primary-text underline-offset-4 hover:underline">{t('admin.cin.referenceTablesLink')}</Link>
        </p>
      )}
    </div>
  );
}
