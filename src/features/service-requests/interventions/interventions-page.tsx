import { useEffect, useMemo } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Wrench } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { DeskListView } from '@/components/shared/list-view/desk-list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { exactMoney } from '@/lib/exact-money';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useProperties } from '@/queries/use-properties';
import { useServiceCategories } from '@/queries/use-service-categories';
import { useInterventionCounts, useInterventions, useLatestInterventions } from '@/queries/use-service-requests';
import type { Property } from '@/types';
import type { ServiceRequest } from '@/types/service-request';
import {
  currentInterventionsSearch,
  INTERVENTIONS_PAGE_SIZE,
  interventionFilterParams,
  interventionListParams,
  readBookingId,
  supplierOptions,
} from './intervention-model';
import { ExportInterventions } from './export-interventions';
import { useInterventionRows } from './intervention-rows';
import { interventionCard, useInterventionsList } from './interventions-list';
import { INTERVENTIONS_PATH, requestInterventionPath } from './paths';
import { useHostPermissions } from './use-host-permissions';
import { useInterventionActions } from './use-intervention-actions';
import { InterventionsSections } from './interventions-sections';

const NO_PROPERTIES: readonly Property[] = [];
const NO_REQUESTS: readonly ServiceRequest[] = [];
const NO_CODES: readonly string[] = [];

/**
 * The interventions of the host (SR-08): what it asked of the suppliers, in the unified list in `server` mode, with the chips, the
 * filters, the order and the one action of a row (the one the server names). The server does the searching, filtering, ordering and
 * paging (`GET /api/service-requests`), so the state and the search reach every intervention and not only the ones of a page. All of it
 * is in the address (`?chip=topay&q=idraulico&f_property=…&page=2`): Back, a refresh and the way back from a page give the list as it was.
 * `?bookingId=` narrows it to the interventions of one stay (the page of a booking links here).
 */
function InterventionsListPage() {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [address] = useSearchParams();
  const bookingId = readBookingId(address);
  const permissions = useHostPermissions();
  const viewsScope = useListViewsScope();
  const actions = useInterventionActions();

  const properties = useProperties({ mode: 'short' });
  const categories = useServiceCategories();
  const latest = useLatestInterventions();
  const suppliers = useMemo(() => supplierOptions(latest.data ?? NO_REQUESTS), [latest.data]);

  const list = useInterventionsList({
    steps: actions.steps,
    busy: actions.busy,
    permissions,
    properties: Array.isArray(properties.data) ? properties.data : NO_PROPERTIES,
    suppliers,
    categories: categories.data ?? NO_CODES,
  });
  const { state } = useListState(list);
  const ready = !properties.isLoading && !categories.isLoading;
  const rows = useInterventions(interventionListParams(state, { bookingId }), { enabled: ready });
  const counts = useInterventionCounts(interventionFilterParams(state, { bookingId }), { enabled: ready });

  const narrowed = state.q.trim() !== '' || Object.keys(state.filters).length > 0 || bookingId !== undefined;
  const nothingAtAll = !narrowed && counts.data?.all === 0 && !counts.isPlaceholderData;
  const { icon: emptyIcon, ...empty } = list.empty;

  const items = rows.data?.items;
  const offset = (state.page - 1) * INTERVENTIONS_PAGE_SIZE;
  const total = rows.data?.total ?? 0;
  const showRows = useInterventionRows((store) => store.show);
  useEffect(() => {
    showRows(items ? { ids: items.map((request) => request.id), offset, total } : null);
    return () => showRows(null);
  }, [items, offset, total, showRows]);

  const openTotals = counts.data?.openTotals ?? [];
  const openTotal =
    counts.data?.openCount && openTotals.length > 0
      ? { label: t('interventions.list.openTotal', { count: counts.data.openCount }), values: { price: openTotals.map((sum) => exactMoney(sum.amountCents, i18n.language, sum.currency)).join(' + ') } }
      : undefined;

  const withoutStay = useMemo(() => {
    const next = new URLSearchParams(address);
    next.delete('bookingId');
    next.delete('page');
    const query = next.toString();
    return `${INTERVENTIONS_PATH}${query ? `?${query}` : ''}`;
  }, [address]);

  return (
    <div className="min-w-0 space-y-5 max-md:space-y-3 xl:px-2" data-testid="interventions-page">
      <DeskHeader
        title={t('interventions.title')}
        description={t('interventions.description')}
        action={nothingAtAll ? undefined : <ExportInterventions list={list} state={state} bookingId={bookingId} />}
        primary={permissions.canRequest ? { label: t('interventions.request'), icon: Plus, to: requestInterventionPath(state.filters.property), testId: 'intervention-new' } : undefined}
      />

      <InterventionsSections />

      {bookingId ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="interventions-stay-filter">
          <span>{t('interventions.list.forStay')}</span>
          <Link to={withoutStay} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
            {t('interventions.list.showAll')}
          </Link>
        </p>
      ) : null}

      {nothingAtAll ? (
        <div className="rounded-lg border bg-card text-card-foreground" data-testid="interventions-empty">
          <EmptyState icon={emptyIcon ?? Wrench} {...empty} />
        </div>
      ) : (
        <div data-guide="interventions" className="min-w-0 rounded-xl"><DeskListView<ServiceRequest>
          list={list}
          card={(request) => interventionCard(request, t, i18n.language)}
          shortSearch={isPhone ? t('interventions.list.searchShort') : undefined}
          countText={(shown, total) => t('interventions.list.shown', { shown, total, count: total })}
          total={openTotal}
          rows={rows.data?.items ?? NO_REQUESTS}
          totalCount={rows.data?.total}
          pageSize={INTERVENTIONS_PAGE_SIZE}
          chipCounts={{ all: counts.data?.all, pending: counts.data?.pending, active: counts.data?.active, topay: counts.data?.toPay, done: counts.data?.done }}
          isLoading={!ready || rows.isLoading}
          isRefreshing={rows.isPlaceholderData}
          isError={rows.isError && !rows.isLoading}
          error={rows.error}
          errorTitle={t('interventions.list.loadError')}
          onRetry={() => void rows.refetch()}
          viewsScope={viewsScope}
          testId="interventions-list"
        /></div>
      )}

      {actions.dialogs}
    </div>
  );
}

export function InterventionsPage() {
  const [address] = useSearchParams();
  const current = currentInterventionsSearch(address);
  if (current) return <Navigate to={{ search: `?${current}` }} replace />;
  return <InterventionsListPage />;
}
