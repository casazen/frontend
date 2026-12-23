import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wrench } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { FilterPill } from '@/components/shared/filter-row';
import { ListView } from '@/components/shared/list-view/list-view';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAllLongRentServiceRequests } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { DEFAULT_REQUEST_TAB, tabOfParam, viewOfTab, type RequestTab } from './long-rent-request-model';
import { useLongRentRequestsList } from './long-rent-requests-list';
import { NewLongRentRequest } from './new-long-rent-request';

const TABS: readonly RequestTab[] = ['open', 'closed', 'all'];
const NO_ROWS: readonly ServiceRequest[] = [];

export function LongRentRequestsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRequest = hasPermission('long-rent', 'property.write');
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = tabOfParam(searchParams.get('tab'));
  const [requesting, setRequesting] = useState(false);
  const openRequest = useCallback(() => setRequesting(true), []);
  const closeRequest = useCallback(() => setRequesting(false), []);

  const { flags } = useFeatureFlags();
  const list = useLongRentRequestsList({ tab, canRequest, onRequest: openRequest, panel: flags.unifiedNavigation === true });
  const requests = useAllLongRentServiceRequests(viewOfTab(tab));

  const chooseTab = (next: RequestTab) =>
    setSearchParams((current) => {
      const copy = new URLSearchParams(current);
      if (next === DEFAULT_REQUEST_TAB) copy.delete('tab');
      else copy.set('tab', next);
      copy.delete('page');
      return copy;
    }, { replace: true });

  return (
    <div className="min-w-0 space-y-6" data-testid="long-rent-requests-page">
      <PageHeader
        title={t('nav.serviceRequests')}
        description={t('longRentRequests.list.description')}
        crumbs="auto"
        primary={canRequest ? { label: t('longRentRequests.list.request'), icon: Wrench, onClick: openRequest, testId: 'long-rent-request-new' } : undefined}
        mobilePrimary="fab"
      />

      <ListView<ServiceRequest>
        list={list}
        filterPills={TABS.map((value) => (
          <FilterPill key={value} aria-pressed={tab === value} onClick={() => chooseTab(value)} data-testid={`long-rent-requests-tab-${value}`}>
            {t(`longRentRequests.list.tabs.${value}`)}
          </FilterPill>
        ))}
        rows={requests.data ?? NO_ROWS}
        isLoading={requests.isLoading}
        isError={requests.isError && !requests.isLoading}
        error={requests.error}
        errorTitle={t('longRentRequests.list.loadError')}
        onRetry={() => void requests.refetch()}
        testId="long-rent-requests-list"
      />

      {requesting ? <NewLongRentRequest onClose={closeRequest} /> : null}
    </div>
  );
}
