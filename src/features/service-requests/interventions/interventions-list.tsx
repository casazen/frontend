import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, BellRing, CalendarCheck, CreditCard, ExternalLink, MessageCircle, Phone, RotateCcw, Wrench, X, XCircle } from 'lucide-react';
import { DeskPill, PropertyCode } from '@/components/shared/desk/desk';
import { defineList } from '@/components/shared/list-view/define-list';
import type { DeskCard } from '@/components/shared/list-view/desk-list-view';
import type { ListMenuEntry, ListRowAction } from '@/components/shared/list-view/list-types';
import { CleaningOrigin } from '@/features/agents/places/cleaning-flow';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { deskDay, deskIsoDay, deskMoment, deskTime, isDeskToday } from '@/lib/desk-when';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceRequest } from '@/types/service-request';
import { requestPlaceName } from '../lib/place';
import { needsAuthorization } from '../prepayment';
import {
  againPathOf,
  canDo,
  DEFAULT_INTERVENTION_CHIP,
  hostActionKind,
  mayDo,
  phoneHref,
  remindWaitText,
  supplierWhatsAppHref,
  type HostPermissions,
} from './intervention-model';
import { exactPriceText, requestMoney } from './intervention-money';
import { InterventionStatusBadge } from './intervention-status-badge';
import { INTERVENTION_DRAWER_KIND, interventionPath, requestInterventionPath } from './paths';
import type { InterventionSteps } from './use-intervention-actions';

export interface InterventionsListOptions {
  steps: InterventionSteps;
  /** A step is running: the one action of a row waits, so that a second tap cannot send it twice. */
  busy: boolean;
  permissions: HostPermissions;
  properties: readonly { id: string; name: string; photoUrls?: readonly string[] }[];
  suppliers: readonly { value: string; label: string }[];
  categories: readonly string[];
}

const isTimed = (iso: string, end?: string | null) => Boolean(end) || deskTime(iso, 'it') !== '00:00';

/** When the job is, and under it what makes the time matter: the hours, the arrival it has to come before, the moment by which the supplier answers. */
function whenParts(request: ServiceRequest, t: TFunction, language: string): { day: string; note: string | null } {
  const start = request.scheduledStart;
  if (!start) return { day: t('interventions.list.noTime'), note: null };
  const end = request.scheduledEnd;
  const today = isDeskToday(start);
  const arrival = request.stay?.arrivalTime && request.stay.checkIn === deskIsoDay(start) ? request.stay.arrivalTime : null;
  if (today && end && arrival) return { day: t('interventions.list.todayBy', { time: deskTime(end, language) }), note: t('interventions.list.beforeArrival', { time: arrival }) };
  const day = today ? t('desk.today') : deskDay(start, language);
  if (request.status === 'Richiesto' && !request.quote && !request.proposal && request.respondBy && Date.parse(request.respondBy) > Date.now()) {
    return { day, note: t('interventions.list.answerBy', { when: deskIsoDay(request.respondBy) === deskIsoDay(start) || isDeskToday(request.respondBy) ? deskTime(request.respondBy, language) : deskMoment(request.respondBy, language) }) };
  }
  const time = isTimed(start, end) ? [deskTime(start, language), end ? deskTime(end, language) : null].filter(Boolean).join('–') : null;
  return { day, note: time };
}

function refundText(request: ServiceRequest, t: TFunction, language: string): string | null {
  const cents = request.paymentRefundedCents ?? 0;
  return cents > 0 ? t('interventions.list.refunded', { amount: requestMoney(cents, request, language) }) : null;
}

/**
 * The list of the interventions of the host (SR-08), drawn by `DeskListView`: the server filters, counts, orders and pages it
 * (`GET /api/service-requests`, SR-08a). **The one action of a row is the one the server names** (`hostAction`): the list reads it and has no
 * state logic of its own; the rest is in the menu «⋯». A person who may not write sees no button (decision SR-D30).
 */
export function useInterventionsList({ steps, busy, permissions, properties, suppliers, categories }: InterventionsListOptions) {
  const { t, i18n } = useTranslation();
  const { canManage, canRequest } = permissions;

  return useMemo(() => {
    const language = i18n.language;

    const primaryOf = (request: ServiceRequest, openDetail?: () => void): ListRowAction | null => {
      if (canManage && request.status === 'Richiesto' && request.quote) {
        return { id: 'quote', label: t('workQueue.reviewQuote'), icon: ExternalLink, onSelect: openDetail, href: openDetail ? undefined : interventionPath(request.id) };
      }
      if (canManage && needsAuthorization(request) && (request.quote || request.proposal || request.price?.amountCents)) {
        return { id: 'authorize', label: t('serviceAuthorization.title'), icon: CreditCard, onSelect: openDetail, href: openDetail ? undefined : interventionPath(request.id) };
      }
      const kind = hostActionKind(request);
      const may = (action: string) => mayDo(action, { canManage, canRequest });

      if (kind === 'none') {
        const wait = remindWaitText(request, t);
        return wait && may('remind') ? { id: 'remind-wait', label: wait, icon: BellRing, disabled: true, testId: 'intervention-row-remind-wait' } : null;
      }
      if (!may(kind)) return null;

      switch (kind) {
        case 'remind':
          return { id: 'remind', label: t('interventions.action.remind'), icon: BellRing, disabled: busy, onSelect: () => steps.remind(request), testId: 'intervention-row-remind' };
        case 'acceptProposal':
          return { id: 'accept', label: t('interventions.action.acceptProposal'), icon: CalendarCheck, disabled: busy, onSelect: () => steps.acceptProposal(request), testId: 'intervention-row-accept' };
        case 'confirmFinalAmount':
          return { id: 'confirm', label: t('interventions.action.confirmAmount'), icon: BadgeCheck, disabled: busy, onSelect: () => steps.confirmAmount(request), testId: 'intervention-row-confirm' };
        case 'pay':
          return { id: 'pay', label: t('interventions.action.pay'), icon: CreditCard, disabled: busy, onSelect: () => steps.pay(request), testId: 'intervention-row-pay' };
        case 'markPaid':
          return { id: 'markPaid', label: t('interventions.action.markPaid'), icon: BadgeCheck, disabled: busy, onSelect: () => steps.markPaid(request), testId: 'intervention-row-mark-paid' };
        case 'requestAgain':
          return request.status !== 'Rifiutato' ? null : { id: 'again', label: t('longRentRequests.next.rejected.action'), shortLabel: t('interventions.action.sendToAnother'), icon: RotateCcw, href: againPathOf(request), testId: 'intervention-row-again' };
        default:
          return null;
      }
    };

    const priceCell = (request: ServiceRequest) => {
      const price = exactPriceText(request, language);
      if (!price) return request.status === 'Rifiutato' || request.status === 'Annullato' ? '—' : t('interventions.list.priceTbd');
      const back = refundText(request, t, language);
      return (
        <>
          {price}
          {back ? <span className="block text-xs text-muted-foreground" data-testid="intervention-refunded">{back}</span> : null}
        </>
      );
    };

    return defineList<ServiceRequest>({
      key: 'interventions',
      title: t('interventions.title'),
      rowKey: (request) => request.id,
      rowLabel: (request) => [requestTitle(request, t), requestPlaceName(request, t)].filter(Boolean).join(' · '),
      columns: [
        {
          id: 'request',
          label: t('interventions.list.columns.request'),
          default: true,
          always: true,
          rowHeader: true,
          className: 'w-[23%]',
          render: (request, cell) => (
            <>
              {cell.open(requestTitle(request, t))}
              {request.urgency === 'Normal' ? null : (
                <DeskPill tone="danger" className="ms-1 align-middle" data-testid="intervention-urgency">{t(`interventions.list.urgency.${request.urgency}`)}</DeskPill>
              )}
              <span className="mt-0.5 block text-xs text-muted-foreground wrap-break-word">
                <PropertyCode code={request.propertyCode} />
                {requestPlaceName(request, t)}
              </span>
              {request.createdByCleaningRoutine ? <span className="block text-xs text-muted-foreground"><CleaningOrigin>{t('workQueue.fromRoutine')}</CleaningOrigin></span> : null}
            </>
          ),
        },
        {
          id: 'when',
          label: t('interventions.list.columns.when'),
          default: true,
          sort: (request) => request.scheduledStart ?? null,
          className: 'w-[13%]',
          render: (request) => {
            const { day, note } = whenParts(request, t, language);
            return (
              <>
                {day}
                {note ? <span className="block text-xs leading-5 text-muted-foreground">{note}</span> : null}
              </>
            );
          },
        },
        {
          id: 'supplier',
          label: t('interventions.list.columns.supplier'),
          default: true,
          className: 'w-[13%]',
          render: (request) => request.supplierName || '—',
        },
        {
          id: 'state',
          label: t('interventions.list.columns.state'),
          default: true,
          sort: (request) => request.status,
          className: 'w-[16%]',
          render: (request) => <InterventionStatusBadge request={request} />,
        },
        {
          id: 'price',
          label: t('interventions.list.columns.price'),
          default: true,
          align: 'end',
          render: priceCell,
        },
        {
          id: 'stay',
          label: t('interventions.list.columns.stay'),
          render: (request) => (request.stay ? <span className="break-words">{request.stay.guestName}</span> : <span className="text-foreground/70">—</span>),
        },
        {
          id: 'requested',
          label: t('interventions.list.columns.requested'),
          sort: (request) => request.createdAt,
          render: (request) => formatRomeDateTime(request.createdAt, language, { day: 'numeric', month: 'short', year: 'numeric' }),
        },
      ],

      search: { label: t('interventions.list.searchLabel'), placeholder: t('interventions.list.searchPlaceholder') },
      chips: [
        { id: 'all', label: t('interventions.list.chips.all'), counted: true },
        { id: 'pending', label: t('interventions.list.chips.pending'), counted: true, hint: t('interventions.list.chips.pendingHint') },
        { id: 'active', label: t('interventions.list.chips.active'), counted: true, hint: t('interventions.list.chips.activeHint') },
        { id: 'topay', label: t('interventions.list.chips.topay'), counted: true, hint: t('interventions.list.chips.topayHint') },
        { id: 'done', label: t('interventions.list.chips.done'), counted: true, hint: t('interventions.list.chips.doneHint') },
      ],
      defaultChip: DEFAULT_INTERVENTION_CHIP,
      filters: [
        {
          id: 'property',
          type: 'select',
          label: t('interventions.list.filters.property'),
          allLabel: t('interventions.list.filters.allProperties'),
          options: properties.map((property) => ({ value: property.id, label: property.name })),
        },
        // The choices are those of the latest interventions: a list of rows is a function, so that an address that names a supplier the
        // list does not know yet is not dropped before the choices have arrived.
        {
          id: 'supplier',
          type: 'select',
          label: t('interventions.list.filters.supplier'),
          allLabel: t('interventions.list.filters.allSuppliers'),
          options: () => suppliers,
        },
        {
          id: 'type',
          type: 'select',
          label: t('interventions.list.filters.category'),
          allLabel: t('interventions.list.filters.allCategories'),
          options: categories.map((code) => ({ value: code, label: getServiceCategoryLabel(code, t) })),
        },
        { id: 'date', type: 'date', label: t('interventions.list.filters.date') },
      ],

      primaryAction: primaryOf,
      menu: (request) => {
        const entries: ListMenuEntry[] = [{ id: 'page', label: t('interventions.action.openPage'), icon: ExternalLink, href: interventionPath(request.id) }];
        const phone = request.supplierContact?.phone?.trim();
        if (phone) entries.push({ id: 'call', label: t('interventions.action.call'), icon: Phone, href: phoneHref(phone), testId: 'intervention-row-call' });
        const whatsApp = supplierWhatsAppHref(request, i18n.language, t);
        if (whatsApp) entries.push({ id: 'whatsapp', label: t('whatsAppLink.open'), icon: MessageCircle, href: whatsApp, external: true, testId: 'intervention-row-whatsapp' });
        if (canRequest && request.status !== 'Rifiutato' && request.hostAction?.kind === 'requestAgain') entries.push({ id: 'again', label: t('interventions.action.requestAgain'), icon: RotateCcw, href: againPathOf(request) });
        if (canManage && canDo(request, 'rejectProposal')) {
          entries.push({ id: 'reject', label: t('interventions.action.rejectProposal'), icon: X, disabled: busy, onSelect: () => steps.rejectProposal(request) });
        }
        if (canManage && canDo(request, 'cancel')) {
          entries.push('separator');
          entries.push({ id: 'cancel', label: t('interventions.action.cancel'), icon: XCircle, danger: true, onSelect: () => steps.cancel(request), testId: 'intervention-row-cancel' });
        }
        return entries;
      },

      rowHref: (request) => interventionPath(request.id),
      detail: { drawerKind: INTERVENTION_DRAWER_KIND },
      csv: { fileName: 'interventi' },

      empty: {
        icon: Wrench,
        title: t('interventions.list.emptyTitle'),
        description: t('interventions.list.emptyDescription'),
        action: canRequest ? { label: t('interventions.request'), href: requestInterventionPath() } : undefined,
      },
      noResults: { title: t('interventions.list.noResultsTitle'), description: t('interventions.list.noResultsDescription') },
      countLabel: (count) => t('interventions.list.count', { count }),
    });
  }, [t, i18n.language, steps, busy, canManage, canRequest, properties, suppliers, categories]);
}

export function interventionCard(request: ServiceRequest, t: TFunction, language: string): DeskCard {
  const { day, note } = whenParts(request, t, language);
  const origin = request.createdByCleaningRoutine ? <CleaningOrigin>{t('workQueue.fromRoutine')}</CleaningOrigin> : request.urgency === 'Normal' ? null : t(`interventions.list.urgency.${request.urgency}`);
  return {
    title: requestTitle(request, t),
    end: exactPriceText(request, language) ?? (request.status === 'Rifiutato' || request.status === 'Annullato' ? '—' : t('interventions.list.priceTbd')),
    lines: [
      <>
        {origin ? <>{origin} · </> : null}
        {request.propertyCode ? <PropertyCode code={request.propertyCode} /> : requestPlaceName(request, t)}
        {request.supplierName ? ` · ${request.supplierName}` : null}
      </>,
      [day, note, refundText(request, t, language)].filter(Boolean).join(' · '),
    ],
    pill: <InterventionStatusBadge request={request} />,
  };
}
