import type { ReactNode } from 'react';
import { TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ReportSuiteAnswer, ReportSuiteFrame } from '@/api/report-suite.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useReportSuiteView } from '@/queries/use-report-suite';
import { useReportFilters } from './report-filters';
import { ReportFiltersBar } from './report-filters-menu';
import { suiteFormat, type SuiteFormat } from './report-suite-format';
import type { ReportView } from './report-suite-views';
import { ReportViewTabs } from './report-view-tabs';

export interface ReportViewContent<T> {
  data: T;
  frame: ReportSuiteFrame;
  format: SuiteFormat;
}

interface ReportSuiteLayoutProps<T> {
  view: ReportView;
  /** The last part of `GET /api/reports/suite/…`, when it is not the name of the view. */
  endpoint?: string;
  children: (content: ReportViewContent<T>) => ReactNode;
}

/** The page of a view: the title, the filters, the ten views, and the answer of the server or why it is not there. */
export function ReportSuiteLayout<T extends ReportSuiteAnswer>({ view, endpoint, children }: ReportSuiteLayoutProps<T>) {
  const { t, i18n } = useTranslation();
  const { filters, query, change, clear } = useReportFilters();
  const answer = useReportSuiteView<T>(endpoint ?? view, query);
  const frame = answer.data?.frame;

  let content: ReactNode;
  if (query === null) {
    content = <p className="text-sm text-(--stone-700)" data-testid="report-suite-no-period">{t('reportsSuite.states.choosePeriod')}</p>;
  } else if (answer.isError) {
    content = <ErrorState title={t('reportsSuite.states.error')} error={answer.error} onRetry={() => void answer.refetch()} />;
  } else if (!answer.data || !frame) {
    content = <ViewSkeleton label={t('reportsSuite.states.loading')} />;
  } else if (frame.properties.length === 0) {
    content = <EmptyState icon={TrendingUp} title={t('reportsSuite.states.emptyTitle')} description={t('reportsSuite.states.emptyText')} />;
  } else {
    content = (
      <div className={cn('space-y-4 transition-opacity', answer.isPlaceholderData && 'opacity-60')} aria-busy={answer.isPlaceholderData || undefined}>
        {children({ data: answer.data, frame, format: suiteFormat(i18n.language, frame, t) })}
      </div>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5" data-testid={`report-suite-${view}`}>
        <PageHeader title={t('reports.title')} crumbs={[]} sectionTabs={false} />
        <div className="space-y-3">
          <ReportFiltersBar filters={filters} frame={frame} onChange={change} onClear={clear} />
          <ReportViewTabs view={view} />
        </div>
        {content}
      </div>
    </AppShell>
  );
}

function ViewSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4" data-testid="report-suite-loading">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-28 rounded-lg" />)}
      </div>
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}
