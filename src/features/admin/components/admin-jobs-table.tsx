import { useState } from 'react';
import { FilterPill, FilterRow, FilterSearchInput } from '@/components/shared/filter-row';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/config';
import { JobStatusBadge } from './job-status-badge';
import type { JobStatus } from '@/types';

interface AdminJobsTableProps {
  jobs: JobStatus[];
  isLoading: boolean;
  failedOnly?: boolean;
  onFilter?: (failed: boolean) => void;
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminJobsTable({ jobs, isLoading, failedOnly, onFilter }: AdminJobsTableProps) {
  const { t } = useTranslation();

  const [query, setQuery] = useState('');
  const matched = jobs.filter(job => matchesSearch(job.jobName, query));
  const failures = matched.filter(job => job.lastStatus === 'Failed');
  const visible = failedOnly ? failures : [...failures, ...matched.filter(job => job.lastStatus !== 'Failed')];

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FilterRow
        label={t('listView.filters.title')}
        search={jobs.length > 0 ? <FilterSearchInput label={t('admin.jobs.table.job')} placeholder={t('commandPalette.title')} value={query} onChange={(event) => setQuery(event.target.value)} /> : null}
        pillsLabel={t('admin.jobs.table.status')}
        pills={onFilter ? (
          <>
            <FilterPill aria-pressed={!failedOnly} count={matched.length} onClick={() => onFilter(false)}>{t('listView.filters.all')}</FilterPill>
            <FilterPill aria-pressed={Boolean(failedOnly)} count={failures.length} onClick={() => onFilter(true)}>{t('admin.staff.failedJobs')}</FilterPill>
          </>
        ) : null}
      />
      <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm max-md:block">
        <thead className="max-md:sr-only">
          <tr className="border-b bg-surface-2 text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">{t('admin.jobs.table.job')}</th>
            <th className="px-3 py-2 font-medium">{t('admin.jobs.table.cron')}</th>
            <th className="px-3 py-2 font-medium">{t('admin.jobs.table.lastRun')}</th>
            <th className="px-3 py-2 font-medium">{t('admin.jobs.table.nextRun')}</th>
            <th className="pb-2 font-medium">{t('admin.jobs.table.status')}</th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {visible.map((job) => (
            <tr key={job.jobName} className="border-b last:border-0 max-md:grid max-md:grid-cols-2 max-md:items-center max-md:gap-x-2 max-md:p-3 max-md:[&>td]:p-1 max-md:[overflow-wrap:anywhere]">
              <td className="px-3 py-3 font-medium max-md:col-span-2">{job.jobName}</td>
              <td className="px-3 py-3 font-mono text-xs text-muted-foreground max-md:col-start-2 max-md:row-start-2">
                {job.cronExpression}
              </td>
              <td className="px-3 py-3 text-muted-foreground">
                <span className="block text-xs md:hidden">{t('admin.jobs.table.lastRun')}</span>
                {formatDate(job.lastRun)}
              </td>
              <td className="px-3 py-3 text-muted-foreground">
                <span className="block text-xs md:hidden">{t('admin.jobs.table.nextRun')}</span>
                {formatDate(job.nextRun)}
              </td>
              <td className="py-3 max-md:col-start-1 max-md:row-start-2">
                <JobStatusBadge status={job.lastStatus} />
              </td>
            </tr>
          ))}
          {visible.length === 0 && (
            <tr>
              <td colSpan={5} className="py-8 text-center text-muted-foreground">
                {t(jobs.length ? 'listView.noResults.title' : 'admin.jobs.table.empty')}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
      <p className="text-sm text-muted-foreground">{t('admin.jobs.refreshInterval')}</p>
    </div>
  );
}
