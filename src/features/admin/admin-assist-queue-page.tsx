import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LifeBuoy } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterBar } from '@/components/shared/list-view/filter-bar';
import { useReturnFocus } from '@/components/shared/list-view/use-return-focus';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/use-workspace';
import { useNow } from '@/hooks/use-now';
import { getHttpStatus } from '@/lib/api-errors';
import { ClientPager } from '@/features/onboarding/components/client-pager';
import { useAssistQueue, useUpdateAssistRequest } from '@/queries/use-admin-onboarding-assist';
import type { AdminAssistRequest, AssistRequestStatus, AssistUpdateStatus, PagedAssistRequests } from '@/types/onboarding.types';
import { AssistRequestRow } from './components/assist-request-row';
import { AssistRequestPanel } from './onboarding-assist/assist-request-panel';

const PAGE_SIZE = 25;

type QueueFilter = 'open' | 'requested' | 'inProgress' | 'done' | 'cancelled' | 'all';
const FILTERS: readonly QueueFilter[] = ['open', 'requested', 'inProgress', 'done', 'cancelled', 'all'];
const FILTER_STATUS: Partial<Record<QueueFilter, AssistRequestStatus>> = {
  requested: 'Requested',
  inProgress: 'InProgress',
  done: 'Done',
  cancelled: 'Cancelled',
};

interface QueueSectionProps {
  title?: string;
  query: UseQueryResult<PagedAssistRequests>;
  page: number;
  onPage: (page: number) => void;
  now: number;
  onOpen: (request: AdminAssistRequest, opener: HTMLElement) => void;
  testId: string;
  empty: string;
}

/**
 * One list of the queue, as the server pages it: loading, a failed read with a retry (never an empty list), the rows and the pager. A 404 is «not found» whatever
 * the cache still holds, and a refresh that fails over older rows says so.
 */
function QueueSection({ title, query, page, onPage, now, onOpen, testId, empty }: QueueSectionProps) {
  const { t } = useTranslation();
  const notFound = query.isError && getHttpStatus(query.error) === 404;
  const failed = query.isError && (!query.data || notFound);
  const stale = query.isError && !failed;
  const data = query.data;

  let body: ReactNode;
  if (query.isLoading) {
    body = (
      <div role="status" aria-busy="true" className="space-y-2 p-4" data-testid={`${testId}-loading`}>
        <span className="sr-only">{t('onboardingPlan.assist.loading')}</span>
        <Skeleton className="h-24 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
        <Skeleton className="h-24 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
      </div>
    );
  } else if (failed || !data) {
    body = notFound ? (
      <ErrorState testId={`${testId}-error`} title={t('onboardingPlan.assist.notFound')} />
    ) : (
      <ErrorState testId={`${testId}-error`} title={t('onboardingPlan.assist.loadError')} error={query.error} onRetry={() => void query.refetch()} showSupport />
    );
  } else {
    const items = Array.isArray(data.items) ? data.items : [];
    const total = Number.isFinite(data.totalCount) ? data.totalCount : items.length;
    const size = data.pageSize > 0 ? data.pageSize : PAGE_SIZE;
    const current = data.page > 0 ? data.page : page;
    const pages = Math.max(1, Math.ceil(total / size));
    body =
      items.length === 0 ? (
        total > 0 ? (
          // The page on screen is past the last one (the staff worked the last requests of it, and the server does not bring the page back): the list is NOT empty, so it never
          // says so, and, since the pager of a list of one page draws nothing, the way to the requests that are left is a button of its own.
          <div className="space-y-2 px-5 py-4 max-md:px-3" data-testid={`${testId}-past-end`}>
            <p className="text-sm text-foreground/70">{t('onboardingPlan.assist.pageEmpty')}</p>
            {current !== pages ? (
              <Button type="button" variant="outline" className="h-auto min-h-11" onClick={() => onPage(pages)} data-testid={`${testId}-past-end-last`}>
                {t('onboardingPlan.assist.lastPage')}
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground max-md:px-3" data-testid={`${testId}-empty`}>
            {empty}
          </p>
        )
      ) : (
        <>
          {stale ? (
            <p role="alert" className="border-b px-5 py-3 text-sm text-danger-foreground max-md:px-3" data-testid={`${testId}-stale`}>
              {t('onboardingPlan.assist.stale')}
            </p>
          ) : null}
          <ul role="list" data-testid={`${testId}-rows`}>
            {items.map((request, index) => (
              <AssistRequestRow key={request.id} request={request} now={now} primary={index === 0 && request.status === 'Requested'} onOpen={onOpen} />
            ))}
          </ul>
          {pages > 1 ? <div className="border-t px-5 py-3 max-md:px-3"><ClientPager page={current} pages={pages} total={total} onPage={onPage} testId={`${testId}-pager`} /></div> : null}
        </>
      );
  }

  return (
    <section className="min-w-0 md:rounded-lg md:border md:bg-card" aria-label={title ?? t('onboardingPlan.assist.listLabel')} data-testid={testId}>
      {title ? (
        <h2 className="text-base font-semibold max-md:mb-2 max-md:text-[13px] md:border-b md:px-5 md:py-4">
          {title}
          {!failed && data ? <span className="md:hidden"> · {data.totalCount}</span> : null}
        </h2>
      ) : null}
      <div className="max-md:rounded-lg max-md:border max-md:bg-card">{body}</div>
    </section>
  );
}

/**
 * `/app/admin/onboarding-assist`, «Richieste di aiuto» (E10/F03/US03/T03, NF-107, NF-15, UX-15): where CasaZen support finds the «Fallo per me» requests of the hosts.
 * The queue is the server's (paged, open requests first and the oldest first) and the page shows what the backend sends: identifiers, the context in words, the
 * property and its comune, the status and the note, never a draft nor a secret. By default it lists the open requests, those to take and those in progress; the
 * pills narrow to one status or widen to all. A request opens in a panel, where it can be taken, done or cancelled with an optional note; the backend logs every action
 * in the log of the host's organization.
 *
 * A platform administrator's page (the server answers to nobody else): a person without the permission of the staff queue opens it and reads that there is no
 * access, with no request sent. Behind the flag `octorateOnboarding`. One update is on its way at a time.
 */
export function AdminAssistQueuePage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const allowed = hasPermission('admin', 'admin.users.read');
  const now = useNow();
  const update = useUpdateAssistRequest();
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((value) => value === params.get('chip')) ?? 'open';
  const setFilter = (value: QueueFilter) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value === 'open') next.delete('chip');
    else next.set('chip', value);
    return next;
  }, { replace: true });
  const [opened, setOpened] = useState<AdminAssistRequest | null>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();
  // One page number for each list of the queue, so that paging the requests to take does not move the ones in progress.
  const [pages, setPages] = useState<Record<string, number>>({});
  const pageOf = (key: string) => pages[key] ?? 1;
  const setPage = (key: string) => (page: number) => setPages((previous) => ({ ...previous, [key]: page }));

  const openView = filter === 'open';
  const requested = useAssistQueue({ status: 'Requested', page: pageOf('requested'), pageSize: PAGE_SIZE }, { enabled: allowed && openView });
  const inProgress = useAssistQueue({ status: 'InProgress', page: pageOf('inProgress'), pageSize: PAGE_SIZE }, { enabled: allowed && openView });
  const single = useAssistQueue({ status: FILTER_STATUS[filter], page: pageOf(filter), pageSize: PAGE_SIZE }, { enabled: allowed && !openView });

  const onUpdate = (id: string, status: AssistUpdateStatus, note?: string) => update.mutateAsync({ id, status, note });
  const onOpen = (request: AdminAssistRequest, opener: HTMLElement) => {
    remember(opener);
    setOpened(request);
  };
  const listed = (openView ? [requested, inProgress] : [single]).flatMap((query) => query.data?.items ?? []);
  const position = opened ? listed.findIndex((request) => request.id === opened.id) : -1;
  const openEmpty =
    openView &&
    requested.isSuccess &&
    inProgress.isSuccess &&
    !requested.isError &&
    !inProgress.isError &&
    (requested.data?.totalCount ?? 1) === 0 &&
    (inProgress.data?.totalCount ?? 1) === 0;

  let content: ReactNode;
  if (!allowed) {
    content = (
      <p className="text-sm text-foreground/70" data-testid="assist-no-access">
        {t('onboardingPlan.assist.noAccess')}
      </p>
    );
  } else if (openView) {
    content = openEmpty ? (
      <div data-testid="assist-empty"><EmptyState icon={LifeBuoy} title={t('onboardingPlan.assist.empty')} titleAs="h2" description={t('onboardingPlan.assist.emptyDescription')} /></div>
    ) : (
      <div className="space-y-4">
        <QueueSection title={t('onboardingPlan.assist.sections.requested')} query={requested} page={pageOf('requested')} onPage={setPage('requested')} now={now} onOpen={onOpen} testId="assist-requested" empty={t('onboardingPlan.assist.emptySection')} />
        <QueueSection title={t('onboardingPlan.assist.sections.inProgress')} query={inProgress} page={pageOf('inProgress')} onPage={setPage('inProgress')} now={now} onOpen={onOpen} testId="assist-in-progress" empty={t('onboardingPlan.assist.emptySection')} />
      </div>
    );
  } else {
    content = <QueueSection query={single} page={pageOf(filter)} onPage={setPage(filter)} now={now} onOpen={onOpen} testId="assist-list" empty={t('onboardingPlan.assist.emptyFiltered')} />;
  }

  return (
    <div className="space-y-4" data-testid="admin-assist-queue-page">
      <PageHeader title={t('onboardingPlan.assist.title')} description={t('onboardingPlan.assist.description')} />

      {allowed ? (
        <>
          <FilterBar
            chipsLabel={t('onboardingPlan.assist.filter.label')}
            chips={FILTERS.map((value) => ({ id: value, label: t(`onboardingPlan.assist.filter.${value}`), active: value === filter, onSelect: () => setFilter(value), testId: `assist-filter-${value}` }))}
            testId="assist-filters"
          />
          <p className="text-[13px] text-muted-foreground" data-testid="assist-notes">{t('onboardingPlan.assist.hostSees')}</p>
        </>
      ) : null}

      {content}

      {opened ? (
        <AssistRequestPanel
          key={opened.id}
          request={opened}
          onUpdate={onUpdate}
          onPrevious={position > 0 ? () => setOpened(listed[position - 1]) : undefined}
          onNext={position >= 0 && position < listed.length - 1 ? () => setOpened(listed[position + 1]) : undefined}
          onClose={() => setOpened(null)}
          onCloseAutoFocus={onCloseAutoFocus}
        />
      ) : null}
    </div>
  );
}
