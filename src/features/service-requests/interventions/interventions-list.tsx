import { requestPlaceName } from '../lib/place';
import { responseDeadline } from './response-deadline';
import { needsAuthorization } from '../prepayment';
import { useMemo, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, BedDouble, BellRing, CalendarCheck, CalendarDays, CreditCard, Euro, ExternalLink, FileText, MessageCircle, Phone, RotateCcw, UserRound, Wrench, X, XCircle } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent, ListMenuEntry, ListRowAction } from '@/components/shared/list-view/list-types';
import { Monogram } from '@/components/shared/monogram';
import { DisputeListBadge } from '../guarantee/dispute-list-badge';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceRequest } from '@/types/service-request';
import { StatusPill } from '@/components/shared/status/status-pill';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import { priceText, whenText } from '../long-rent/long-rent-request-model';
import {
  againPathOf,
  canDo,
  DEFAULT_INTERVENTION_CHIP,
  hostActionKind,
  isOver,
  mayDo,
  phoneHref,
  remindWaitText,
  stayLabel,
  supplierWhatsAppHref,
  waitsForHost,
  type HostPermissions,
} from './intervention-model';
import { INTERVENTION_DRAWER_KIND, interventionPath, requestInterventionPath } from './paths';
import { InterventionStatusBadge } from './intervention-status-badge';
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

function subLine(request: ServiceRequest, t: TFunction): string {
  const urgency = request.urgency === 'Normal' ? null : t(`interventions.list.urgency.${request.urgency}`);
  return [requestPlaceName(request, t), request.propertyCity, request.createdByCleaningRoutine && t('workQueue.fromRoutine'), urgency].filter(Boolean).join(' · ');
}

function whenCell(request: ServiceRequest, t: TFunction, language: string): ReactNode {
  const when = whenText(request, language, t);
  if (!when.day) return <span className="text-foreground/70">{t('interventions.list.noTime')}</span>;
  return (
    <>
      <span className="block">{when.day}</span>
      {when.time ? <span className="block text-sm text-foreground/70">{when.time}</span> : null}
    </>
  );
}

function whenLine(request: ServiceRequest, t: TFunction, language: string): string {
  const when = whenText(request, language, t);
  return [when.day, when.time].filter(Boolean).join(' · ') || t('interventions.list.noTime');
}

function refundText(request: ServiceRequest, t: TFunction, language: string): string | null {
  const cents = request.paymentRefundedCents ?? 0;
  return cents > 0 ? t('interventions.list.refunded', { amount: formatMoney(cents, language, request.price?.currency) }) : null;
}

function stateNote(request: ServiceRequest, t: TFunction, language: string): string | null {
  const deadline = responseDeadline(request, language, t);
  if (deadline) return deadline;
  switch (hostActionKind(request)) {
    case 'acceptProposal':
      return t('interventions.list.note.proposal');
    case 'confirmFinalAmount':
      return t('interventions.list.note.amount');
    default:
      return null;
  }
}

/**
 * The list of the interventions of the host (SR-08) on the unified list (UI-14), in `server` mode: the server filters it, counts the
 * chips, orders it and pages it (`GET /api/service-requests`, SR-08a), and the list shows the rows as they come.
 *
 * Five columns: what and where, when, the supplier, the state and the price. Linked stays appear below the property. **The one action of a row is the one the server names** (`hostAction`): the list reads it and has no state logic of its own;
 * the rest is in the menu «⋯». A person who may not write sees no button (decision SR-D30). The name of a row opens its drawer (UI-15, the
 * same one the calendar opens); «Apri la scheda» leads to the page.
 *
 */
export function useInterventionsList({ steps, busy, permissions, properties, suppliers, categories }: InterventionsListOptions) {
  const { t, i18n } = useTranslation();
  const { canManage, canRequest } = permissions;

  return useMemo(() => {
    const language = i18n.language;
    const coverOf = new Map(properties.map((property) => [property.id, displayableMediaUrls(property.photoUrls)]));

    const primaryOf = (request: ServiceRequest): ListRowAction | null => {
      if (canManage && request.status === 'Richiesto' && request.quote) {
        return { id: 'quote', label: t('workQueue.reviewQuote'), icon: ExternalLink, href: interventionPath(request.id) };
      }
      if (canManage && needsAuthorization(request) && (request.quote || request.proposal || request.price?.amountCents)) {
        return { id: 'authorize', label: t('serviceAuthorization.title'), icon: CreditCard, href: interventionPath(request.id) };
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
          return { id: 'again', label: t('interventions.action.requestAgain'), icon: RotateCcw, href: againPathOf(request), testId: 'intervention-row-again' };
        default:
          return null;
      }
    };

    const stateCell = (request: ServiceRequest) => {
      const note = stateNote(request, t, language);
      return (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <InterventionStatusBadge request={request} />
          <DisputeListBadge dispute={request.dispute} perspective="payer" />
          {note ? (
            <span className="text-xs font-medium text-warning-foreground" data-testid="intervention-state-note">
              {note}
            </span>
          ) : null}
        </div>
      );
    };

    const priceCell = (request: ServiceRequest) => {
      const price = priceText(request, language);
      if (!price) return <span className="text-foreground/70">{t('interventions.list.priceTbd')}</span>;
      const back = refundText(request, t, language);
      return (
        <>
          <span className="block whitespace-nowrap font-medium">{price}</span>
          {back ? <span className="block whitespace-nowrap text-xs text-foreground/70" data-testid="intervention-refunded">{back}</span> : null}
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
          render: (request, cell) => {
            const sub = subLine(request, t);
            return (
              <span className="flex min-w-0 items-start gap-3">
                <CategoryMark category={request.category} className="size-9 rounded-lg" />
                <span className="block min-w-0">
                  {cell.open(requestTitle(request, t))}
                  {request.kind === 'Quote' ? (
                    <StatusPill tone="info" icon={FileText} className="ms-2 align-middle" data-testid="intervention-kind-quote">{t('interventions.kind.Quote')}</StatusPill>
                  ) : null}
                  {sub ? <span className="mt-0.5 block break-words text-sm font-normal text-foreground/70">{sub}</span> : null}
                  {request.stay ? (
                    <span className="mt-0.5 block break-words text-sm font-normal">
                      {t('interventions.detail.stay')} · {stayLabel(request.stay, language, t)}
                    </span>
                  ) : null}
                </span>
              </span>
            );
          },
        },
        {
          id: 'when',
          label: t('interventions.list.columns.when'),
          default: true,
          sort: (request) => request.scheduledStart ?? null,
          render: (request) => whenCell(request, t, language),
        },
        {
          id: 'supplier',
          label: t('interventions.list.columns.supplier'),
          default: true,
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
          id: 'state',
          label: t('interventions.list.columns.state'),
          default: true,
          sort: (request) => request.status,
          render: stateCell,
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
        { id: 'topay', label: t('interventions.list.chips.topay'), urgent: true, hint: t('interventions.list.chips.topayHint') },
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
        if (canManage && canDo(request, 'rejectProposal')) {
          entries.push({ id: 'reject', label: t('interventions.action.rejectProposal'), icon: X, disabled: busy, onSelect: () => steps.rejectProposal(request) });
        }
        if (canManage && canDo(request, 'cancel')) {
          entries.push('separator');
          entries.push({ id: 'cancel', label: t('interventions.action.cancel'), icon: XCircle, danger: true, onSelect: () => steps.cancel(request), testId: 'intervention-row-cancel' });
        }
        return entries;
      },

      card: (request): ListCardContent => {
        const note = stateNote(request, t, language);
        const cover = request.propertyId ? coverOf.get(request.propertyId) : undefined;
        return {
          lead: cover?.length ? <PropertyThumb photoUrls={cover} className="size-12 rounded-lg" /> : <CategoryMark category={request.category} className="size-12 rounded-lg" />,
          title: requestTitle(request, t),
          sub: subLine(request, t) || undefined,
          status: (
            <span className="flex flex-wrap items-center gap-1">
              <InterventionStatusBadge request={request} />
              <DisputeListBadge dispute={request.dispute} perspective="payer" />
            </span>
          ),
          meta: [
            ...(request.stay ? [{ icon: BedDouble, label: t('interventions.detail.stay'), text: stayLabel(request.stay, language, t) }] : []),
            { icon: CalendarDays, label: t('interventions.list.columns.when'), text: whenLine(request, t, language) },
            { icon: UserRound, label: t('interventions.list.columns.supplier'), text: request.supplierName || '—' },
            { icon: Euro, label: t('interventions.list.columns.price'), text: [priceText(request, language) ?? t('interventions.list.priceTbd'), refundText(request, t, language)].filter(Boolean).join(' · ') },
            ...(note ? [{ text: note }] : []),
          ],
        };
      },
      swipe: (request) => {
        const primary = primaryOf(request);
        return primary && !primary.disabled
          ? { left: { id: primary.id, label: primary.label, icon: primary.icon, tone: 'success', href: primary.href, onSelect: primary.onSelect } }
          : undefined;
      },

      rowHref: (request) => interventionPath(request.id),
      detail: { drawerKind: INTERVENTION_DRAWER_KIND },
      rowTone: (request) => (waitsForHost(request) || (request.status === 'Richiesto' && request.quote) ? 'urgent' : isOver(request.status) ? 'done' : undefined),
      cardsUntil: 'xl',
      csv: false,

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
