import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { DetailPosition } from '@/components/shared/detail-drawer/detail-position';
import { neighbours } from '@/components/shared/detail-drawer/list-neighbours';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { filterListRows, sortListRows } from '@/components/shared/list-view/list-data';
import { readListState } from '@/components/shared/list-view/list-state';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { useLongRentServiceRequest, useShownLongRentServiceRequests } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { LongRentRequestPanel } from './long-rent-request-detail-page';
import { tabOfParam, viewOfTab } from './long-rent-request-model';
import { useLongRentRequestsList } from './long-rent-requests-list';
import { LONG_RENT_REQUEST_DRAWER_KIND } from './paths';

const NO_ROWS: readonly ServiceRequest[] = [];
const noop = () => {};

export function LongRentRequestDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data } = useLongRentServiceRequest(id);
  return <>{data ? requestTitle(data, t) : ''}</>;
}

/** The requests of the tab as the list shows them now (tab, search and order are in the address), read from the cache the list filled. */
function useShownRequests() {
  const { i18n } = useTranslation();
  const [params] = useSearchParams();
  const tab = tabOfParam(params.get('tab'));
  const list = useLongRentRequestsList({ tab, canRequest: false, onRequest: noop, panel: true });
  const requests = useShownLongRentServiceRequests(viewOfTab(tab));
  const all = requests.data ?? NO_ROWS;
  return useMemo(() => {
    const state = readListState(list, params);
    return sortListRows(list, filterListRows(list, all, state), state.sort, i18n.language);
  }, [list, params, all, i18n.language]);
}

export function LongRentRequestDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const rows = useShownRequests();
  const { index, previous, next } = neighbours(rows, id);

  return (
    <div className="space-y-4">
      {index >= 0 ? (
        <DetailPosition
          label={t('longRentRequests.panel.position', { index: index + 1, count: rows.length })}
          previousLabel={t('longRentRequests.panel.previous')}
          nextLabel={t('longRentRequests.panel.next')}
          onPrevious={previous ? () => drawer.open(LONG_RENT_REQUEST_DRAWER_KIND, previous.id) : undefined}
          onNext={next ? () => drawer.open(LONG_RENT_REQUEST_DRAWER_KIND, next.id) : undefined}
          testId="long-rent-request-panel"
        />
      ) : null}
      <LongRentRequestPanel id={id} />
    </div>
  );
}
