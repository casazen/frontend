import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { useAdminJobs } from '@/queries/use-admin';
import { AdminJobsTable } from './components/admin-jobs-table';

export function AdminJobsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminJobs();
  const refresh = () => void refetch();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.jobs.title')}
        description={t('admin.jobs.description')}
        action={<Button variant="outline" loading={isRefetching} disabled={isLoading} onClick={refresh}>{isRefetching ? null : <RefreshCw className="size-4" aria-hidden="true" />}{t('admin.dashboard.refresh')}</Button>}
        phoneActions={<Button variant="ghost" size="icon" className="size-11" aria-label={t('admin.dashboard.refresh')} disabled={isLoading || isRefetching} onClick={refresh}><RefreshCw className="size-5" aria-hidden="true" /></Button>}
      />
      <AdminJobsTable jobs={data ?? []} isLoading={isLoading} isError={isError} error={error} onRetry={refresh} />
    </div>
  );
}
