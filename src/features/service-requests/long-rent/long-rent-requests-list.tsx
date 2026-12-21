import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { CalendarDays, Euro, UserRound, Wrench } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent, ListDefinition } from '@/components/shared/list-view/list-types';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { DisputeListBadge } from '../guarantee/dispute-list-badge';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { ServiceRequest } from '@/types/service-request';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import {
  hostPhaseOf,
  isClosedRequest,
  notesSnippet,
  hostAmountCents,
  priceText,
  statusRank,
  waitsForLandlord,
  whenText,
  type RequestTab,
} from './long-rent-request-model';
import { LONG_RENT_REQUEST_DRAWER_KIND, longRentRequestPath } from './paths';

export interface LongRentRequestsListOptions {
  tab: RequestTab;
  canRequest: boolean;
  onRequest: () => void;
  /** A row opens the request in the panel over the list (`?detail=long-rent-request:<id>`); the page stays at its own address. */
  panel?: boolean;
}

function subLine(request: ServiceRequest): string {
  return [request.propertyName, notesSnippet(request.notes)].filter(Boolean).join(' · ');
}

function whenCell(request: ServiceRequest, t: TFunction, language: string): ReactNode {
  const when = whenText(request, language, t);
  if (!when.day) return <span className="text-foreground/70">{t('longRentRequests.list.noTime')}</span>;
  return (
    <>
      <span className="block">{when.day}</span>
      {when.time ? <span className="block text-sm text-foreground/70">{when.time}</span> : null}
    </>
  );
}

function priceCell(request: ServiceRequest, t: TFunction, language: string): ReactNode {
  const price = priceText(request, language);
  return price ? <span className="whitespace-nowrap font-medium">{price}</span> : <span className="text-foreground/70">{t('longRentRequests.list.priceTbd')}</span>;
}

/**
 * The list of the requests to a supplier of Affitti lunghi (LR-08b) on the unified list (UI-14), in `client` mode: the page hands
 * over every request of the tab (the server narrows them by `view`, LR-08a) and the list searches and sorts them. Five columns,
 * the state in a `StatusBadge` of the host, a card on a phone, and the empty list in the words of the tab it is under.
 *
 * Not here: the tenant of the lease the request is for, nor the lease itself (a request is tied to the property, not to a lease),
 * and the CSV of the list.
 */
export function useLongRentRequestsList({ tab, canRequest, onRequest, panel = false }: LongRentRequestsListOptions): ListDefinition<ServiceRequest> {
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  return useMemo(() => {
    const emptyOf = {
      open: { title: t('longRentRequests.list.empty.open.title'), description: t('longRentRequests.list.empty.open.description') },
      closed: { title: t('longRentRequests.list.empty.closed.title'), description: t('longRentRequests.list.empty.closed.description') },
      all: { title: t('longRentRequests.list.empty.all.title'), description: t('longRentRequests.list.empty.all.description') },
    }[tab];

    return defineList<ServiceRequest>({
      key: 'long-rent-requests',
      title: t('nav.serviceRequests'),
      rowKey: (request) => request.id,
      rowLabel: (request) => [requestTitle(request, t), request.propertyName].filter(Boolean).join(' · '),
      columns: [
        {
          id: 'request',
          label: t('longRentRequests.list.columns.request'),
          always: true,
          default: true,
          rowHeader: true,
          sort: (request) => requestTitle(request, t),
          render: (request, cell) => {
            const sub = subLine(request);
            return (
              <span className="flex min-w-0 items-start gap-3">
                <CategoryMark category={request.category} className="size-9 rounded-lg" />
                <span className="block min-w-0">
                  {cell.open(requestTitle(request, t))}
                  {sub ? <span className="mt-0.5 block break-words text-sm font-normal text-foreground/70">{sub}</span> : null}
                </span>
              </span>
            );
          },
        },
        {
          id: 'when',
          label: t('longRentRequests.list.columns.when'),
          default: true,
          sort: (request) => request.scheduledStart ?? null,
          render: (request) => whenCell(request, t, language),
        },
        {
          id: 'supplier',
          label: t('longRentRequests.list.columns.supplier'),
          default: true,
          sort: (request) => request.supplierName ?? null,
          render: (request) =>
            request.supplierName ? (
              <span className="flex min-w-0 items-center gap-2">
                <Monogram name={request.supplierName} className="size-8 rounded-lg text-xs" />
                <span className="min-w-0 break-words">{request.supplierName}</span>
              </span>
            ) : (
              <span className="break-words">—</span>
            ),
        },
        {
          id: 'status',
          label: t('longRentRequests.list.columns.status'),
          default: true,
          sort: (request) => statusRank(request.status),
          render: (request) => (
            <span className="flex min-w-0 flex-col items-start gap-1">
              <StatusBadge kind="request" status={request.status} />
              <DisputeListBadge dispute={request.dispute} perspective="payer" />
            </span>
          ),
        },
        {
          id: 'price',
          label: t('longRentRequests.list.columns.price'),
          default: true,
          align: 'end',
          sort: (request) => hostAmountCents(request),
          render: (request) => priceCell(request, t, language),
        },
      ],
      search: {
        label: t('longRentRequests.list.search.label'),
        placeholder: t('longRentRequests.list.search.placeholder'),
        text: (request) =>
          [requestTitle(request, t), getServiceCategoryLabel(request.category, t), request.notes, request.propertyName, request.supplierName]
            .filter(Boolean)
            .join(' '),
      },
      primaryAction: (request, openDetail) =>
        panel && openDetail
          ? { id: 'open', label: t('longRentRequests.list.open'), onSelect: openDetail }
          : { id: 'open', label: t('longRentRequests.list.open'), href: longRentRequestPath(request.id) },
      rowHref: (request) => longRentRequestPath(request.id),
      ...(panel ? { detail: { drawerKind: LONG_RENT_REQUEST_DRAWER_KIND } } : {}),
      rowTone: (request) => (waitsForLandlord(hostPhaseOf(request)) ? 'urgent' : isClosedRequest(request.status) ? 'done' : undefined),
      card: (request): ListCardContent => {
        const when = whenText(request, language, t);
        const price = priceText(request, language);
        return {
          lead: <CategoryMark category={request.category} className="size-12 rounded-lg" />,
          title: requestTitle(request, t),
          sub: subLine(request) || undefined,
          status: (
            <span className="flex flex-wrap items-center gap-1">
              <StatusBadge kind="request" status={request.status} />
              <DisputeListBadge dispute={request.dispute} perspective="payer" />
            </span>
          ),
          meta: [
            { icon: CalendarDays, label: t('longRentRequests.list.columns.when'), text: [when.day, when.time].filter(Boolean).join(' · ') || t('longRentRequests.list.noTime') },
            { icon: UserRound, label: t('longRentRequests.list.columns.supplier'), text: request.supplierName || '—' },
            { icon: Euro, label: t('longRentRequests.list.columns.price'), text: price ?? t('longRentRequests.list.priceTbd') },
          ],
        };
      },
      cardsUntil: 'xl',
      csv: false,
      countLabel: (count) => t('longRentRequests.list.count', { count }),
      empty: {
        icon: Wrench,
        ...emptyOf,
        action: tab !== 'closed' && canRequest ? { label: t('longRentRequests.list.request'), onClick: onRequest } : undefined,
      },
      noResults: { title: t('longRentRequests.list.noResults.title'), description: t('longRentRequests.list.noResults.description') },
    });
  }, [t, language, tab, canRequest, onRequest, panel]);
}
