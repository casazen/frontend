import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AdminJobsTable } from './components/admin-jobs-table';
import { useAdminJobs } from '@/queries/use-admin';

export function AdminJobsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const failed = params.get('result') === 'failed';
  const { data, isLoading, isError, refetch, isRefetching } = useAdminJobs();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.jobs.title')}
        description={t('admin.jobs.description')}
        action={!isError && <Button variant="outline" loading={isRefetching} disabled={isLoading} onClick={() => void refetch()}>{t('admin.dashboard.refresh')}</Button>}
      />
      {isError ? (
        <div className="space-y-3 py-8 text-center">
          <p className="text-destructive">{t('admin.jobs.loadError')}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {t('admin.jobs.retry')}
          </Button>
        </div>
      ) : (
        <AdminJobsTable jobs={data ?? []} isLoading={isLoading} failedOnly={failed}
          onFilter={(active) => {
            const next = new URLSearchParams(params);
            if (active) next.set('result', 'failed');
            else next.delete('result');
            setParams(next);
          }} />
      )}

    </div>
  );
}
