import { useMemo } from 'react';
import { Workflow } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { JobStatus } from '@/types';
import { JobStatusBadge } from './job-status-badge';

interface AdminJobsTableProps {
  jobs: JobStatus[];
  isLoading: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
}

const isFailed = (job: JobStatus) => job.lastStatus === 'Failed';

export function AdminJobsTable({ jobs, isLoading, isError, error, onRetry }: AdminJobsTableProps) {
  const { t, i18n } = useTranslation();
  const rows = useMemo(() => [...jobs.filter(isFailed), ...jobs.filter((job) => !isFailed(job))], [jobs]);
  const list = useMemo(() => {
    const when = (value: string | null) => value ? formatRomeDateTime(value, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
    const short = (value: string | null) => value
      ? formatRomeDateTime(value, i18n.language, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '—';
    const nameOf = (job: JobStatus) => t(`admin.jobs.names.${job.jobName}`, { defaultValue: '' });
    const mono = (value: string) => <span className="font-mono text-[13px]">{value}</span>;
    return defineList<JobStatus>({
      key: 'admin-jobs',
      title: t('admin.jobs.title'),
      rowKey: (job) => job.jobName,
      rowLabel: (job) => job.jobName,
      singleRow: true,
      csv: false,
      search: { label: t('admin.jobs.search'), placeholder: t('admin.jobs.search'), text: (job) => `${job.jobName} ${nameOf(job)}` },
      chipParam: 'result',
      chips: [
        { id: 'all', label: t('listView.filters.all'), hidden: true },
        { id: 'failed', label: t('admin.staff.failedJobs'), counted: true, test: isFailed },
      ],
      filterNote: t('admin.jobs.refreshInterval'),
      columns: [
        { id: 'job', label: t('admin.jobs.table.job'), always: true, rowHeader: true, className: '[overflow-wrap:anywhere]', render: (job) => <>{job.jobName}{nameOf(job) ? <span className="block text-xs font-normal text-muted-foreground">{nameOf(job)}</span> : null}</> },
        { id: 'cron', label: t('admin.jobs.table.cron'), always: true, render: (job) => mono(job.cronExpression) },
        { id: 'lastRun', label: t('admin.jobs.table.lastRun'), always: true, render: (job) => when(job.lastRun) },
        { id: 'nextRun', label: t('admin.jobs.table.nextRun'), always: true, render: (job) => when(job.nextRun) },
        { id: 'status', label: t('admin.jobs.table.status'), always: true, cardStatus: true, render: (job) => <JobStatusBadge status={job.lastStatus} /> },
      ],
      card: (job) => ({
        title: job.jobName,
        sub: <>{nameOf(job) ? <span className="block">{nameOf(job)}</span> : null}{mono(job.cronExpression)} · {t('admin.jobs.runs', { last: short(job.lastRun), next: short(job.nextRun) })}</>,
        status: <JobStatusBadge status={job.lastStatus} />,
      }),
      countLabel: (count) => t('admin.jobs.count', { count }),
      empty: { icon: Workflow, title: t('admin.jobs.table.empty'), description: t('admin.jobs.table.emptyDescription') },
    });
  }, [t, i18n.language]);

  return (
    <ListView list={list} rows={rows} isLoading={isLoading} isError={isError} error={error} errorTitle={t('admin.jobs.loadError')} onRetry={onRetry} viewsScope={null} testId="admin-jobs" />
  );
}
