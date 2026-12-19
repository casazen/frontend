import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useCanOpenEntry } from '@/hooks/use-can-open-entry';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { guestsApi } from '@/api/guests.api';
import { useGuestsList } from './guests-list';
import { GuestsSubTabs } from './guests-sub-tabs';

const PAGE_SIZE = 20;
const CRM_GROUPS_PATH = '/app/short-rent/crm/segments';

export function GuestsPage() {
  const { t } = useTranslation();
  const list = useGuestsList();
  const viewsScope = useListViewsScope();
  const { state } = useListState(list);
  const search = state.q.trim();
  const { flags } = useFeatureFlags();
  const canOpenGroups = useCanOpenEntry(CRM_GROUPS_PATH);

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['guests', { search, page: state.page }],
    queryFn: () => guestsApi.getAll({ search: search || undefined, page: state.page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  return (
    <AppShell>
      <div className="space-y-3">
        <PageHeader
          title={t('guests.title')}
          action={flags.unifiedNavigation && canOpenGroups ? (
            <Link to={CRM_GROUPS_PATH} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-text hover:underline" data-testid="guests-crm-link">
              <Megaphone aria-hidden="true" className="size-4" />{t('guests.crmLink')}
            </Link>
          ) : undefined}
        />
        <GuestsSubTabs />

        <ListView
          list={list}
          mode="server"
          rows={data?.items ?? []}
          totalCount={data?.totalCount}
          pageSize={PAGE_SIZE}
          isLoading={isLoading}
          isRefreshing={isPlaceholderData}
          isError={isError && !isLoading}
          error={error}
          errorTitle={t('guests.loadError')}
          onRetry={() => void refetch()}
          viewsScope={viewsScope}
          testId="guest-list"
        />
      </div>
    </AppShell>
  );
}
