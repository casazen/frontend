import type { i18n as I18nInstance, TFunction } from 'i18next';
import { Brush, CalendarClock, CalendarPlus, CheckCircle2, ClipboardList, Hourglass, House, IdCard, Inbox, LogIn, LogOut, Receipt, Send, ShieldCheck, Undo2, Wallet, Workflow, Wrench, XCircle, type LucideIcon } from 'lucide-react';
import type { TimelineEvent, TimelineTone } from '@/components/shared/timeline/timeline';
import { getAlloggiatiStatusLabel, getBookingSourceLabel, getPaymentMethodLabel, getServiceCategoryLabel } from '@/lib/i18n-labels';
import { hostExtraStatus } from '@/features/guest-portal/guest-host-extra-model';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { ACTION_OUTCOME_KEYS, actionLabelKey, executionHeadline } from '@/lib/routine-model';
import { formatRomeDateTime, romeDateOf } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { BookingTimelineEvent, BookingTimelineKind } from '@/types';

const ICONS: Record<BookingTimelineKind, LucideIcon> = {
  Created: CalendarPlus,
  RequestReceived: Inbox,
  GuestEmailPending: Hourglass,
  ApprovalPending: Hourglass,
  PaymentPending: Hourglass,
  HostConfirmationPending: Hourglass,
  PaymentReceived: Wallet,
  Confirmed: CheckCircle2,
  CheckInLinkSent: Send,
  GuestDocumentsReceived: IdCard,
  Arrived: LogIn,
  NoShowMarked: Undo2,
  Alloggiati: ShieldCheck,
  CheckoutWizardStarted: ClipboardList,
  CheckedOut: LogOut,
  Cancelled: XCircle,
  Refund: Undo2,
  ServiceRequested: Wrench,
  ServiceAccepted: CheckCircle2,
  ServiceDeclined: XCircle,
  ServiceProposed: CalendarClock,
  ServiceQuoted: Receipt,
  ServiceQuoteRejected: XCircle,
  ServiceQuoteWithdrawn: Undo2,
  ServiceStarted: Wrench,
  ServiceCompleted: CheckCircle2,
  ServiceCancelled: XCircle,
  ServicePaid: Wallet,
  RoutineExecution: Workflow,
  CleaningScheduled: Brush,
  PropertyReady: House,
  GuestExtraRequested: Inbox,
  BookingModified: CalendarClock,
  GuestChangeRequested: Inbox,
  GuestChangeAccepted: CheckCircle2,
  GuestChangeDeclined: XCircle,
};

/**
 * How an entry weighs. What is past is quiet (grey), except the two milestones, the confirmation and the money that came in; what
 * waits for the host is `warning`, what waits for the guest or the bank is `info`, a communication or a refund that failed is `danger`.
 */
function toneOf({ kind, state, data }: BookingTimelineEvent): TimelineTone {
  switch (kind) {
    case 'ApprovalPending':
    case 'HostConfirmationPending':
      return 'warning';
    case 'GuestEmailPending':
    case 'PaymentPending':
      return 'info';
    case 'RoutineExecution':
      return executionHeadline(data.routineOutcome ?? '', data.routineActions ?? []).tone;
    case 'NoShowMarked':
    case 'ServiceDeclined':
    case 'ServiceQuoteRejected':
    case 'ServiceQuoteWithdrawn':
      return 'warning';
    case 'PropertyReady':
    case 'Confirmed':
    case 'PaymentReceived':
      return 'success';
    case 'CheckInLinkSent':
      return state === 'Current' ? 'info' : 'neutral';
    case 'Alloggiati':
      if (data.alloggiatiStatus === 'Errore' || data.alloggiatiStatus === 'Rifiutato') return 'danger';
      return state === 'Current' ? 'warning' : 'neutral';
    case 'Refund':
      if (data.refundStatus === 'Failed') return 'danger';
      if (state === 'Done') return 'neutral';
      return data.refundStatus === 'RequiresAction' ? 'warning' : 'info';
    default:
      return 'neutral';
  }
}

function titleOf({ kind, data }: BookingTimelineEvent, t: TFunction, i18n: Pick<I18nInstance, 'exists'>): string {
  if (kind === 'RoutineExecution' && data.routineOutcome) {
    const outcome = executionHeadline(data.routineOutcome, data.routineActions ?? []);
    return [t('booking.timeline.kind.RoutineExecution'), t(outcome.labelKey)].join(' · ');
  }
  if (data.serviceCategory === 'cleaning' && (kind === 'ServiceRequested' || kind === 'ServiceAccepted' || kind === 'ServiceCompleted')) {
    return t(`booking.timeline.cleaning.${kind}`);
  }
  const key = kind === 'Refund' && data.refundStatus ? `booking.timeline.refund.${data.refundStatus}` : `booking.timeline.kind.${kind}`;
  return i18n.exists(key) ? t(key) : kind;
}

function actorOf({ actor, routineName, supplierName }: BookingTimelineEvent['data'], t: TFunction): string | undefined {
  if (!actor) return undefined;
  if (actor === 'Routine' && routineName?.trim()) return t('booking.timeline.namedRoutine', { name: routineName.trim() });
  if (actor === 'Supplier' && supplierName?.trim()) return supplierName.trim();
  return t(`booking.timeline.actor.${actor}`);
}

function serviceDetails({ data, kind }: Pick<BookingTimelineEvent, 'data' | 'kind'>, t: TFunction, language: string): string | undefined {
  const name = data.serviceName?.trim() || (data.serviceCategory && getServiceCategoryLabel(data.serviceCategory, t));
  const supplier = data.actor !== 'Supplier' && data.supplierName?.trim();
  const start = data.scheduledStartUtc;
  const end = data.scheduledEndUtc;
  let when: string | undefined;
  if (start && ['CleaningScheduled', 'ServiceRequested', 'ServiceProposed', 'ServiceAccepted'].includes(kind)) {
    when = formatRomeDateTime(start, language);
    if (end) {
      const timeOnly = romeDateOf(start) === romeDateOf(end);
      when += ' – ' + formatRomeDateTime(end, language, timeOnly ? { hour: '2-digit', minute: '2-digit' } : undefined);
    }
  }
  const extraStatus = data.extraStatus && hostExtraStatus(language.startsWith('it') ? 'it' : 'en', data.extraStatus);
  const calendar = data.agreedCalendar === 'EarlyCheckIn' ? t('portalSetupDialog.earlyTime')
    : data.agreedCalendar === 'LateCheckOut' ? t('portalSetupDialog.lateTime') : undefined;
  return [name || calendar, supplier, when, extraStatus, data.agreedTime].filter(Boolean).join(' · ') || undefined;
}

function descriptionOf({ kind, state, data }: BookingTimelineEvent, t: TFunction, language: string, currency: string): string | undefined {
  const date = (instant: string) => formatRomeDateTime(instant, language);
  if (kind.startsWith('Service') || kind.startsWith('GuestExtra') || kind === 'CleaningScheduled') {
    return serviceDetails({ kind, data }, t, language);
  }
  switch (kind) {
    case 'RoutineExecution':
      return data.routineActions?.map(action => {
        const label = actionLabelKey(action.type) ?? 'booking.timeline.routineAction';
        return [t(label), t(ACTION_OUTCOME_KEYS[action.outcome])].join(' · ');
      }).join('\n');
    case 'Created':
    case 'RequestReceived':
      return data.source ? t('booking.timeline.source', { source: getBookingSourceLabel(data.source, t) }) : undefined;
    case 'GuestEmailPending':
      return data.expiresAt ? t('booking.timeline.expiresOn', { date: date(data.expiresAt) }) : undefined;
    case 'ApprovalPending':
      return data.expiresAt ? t('booking.list.respondBy', { date: date(data.expiresAt) }) : undefined;
    case 'PaymentReceived':
    case 'Refund': {
      const amount = typeof data.amount === 'number' ? formatCurrency(data.amount, currency) : '';
      const method = kind === 'PaymentReceived' && data.method ? getPaymentMethodLabel(data.method, t) : '';
      return [amount, method].filter(Boolean).join(' · ') || undefined;
    }
    case 'CheckInLinkSent':
      return data.linkState ? t(`booking.timeline.linkState.${data.linkState}`) : undefined;
    case 'CheckoutWizardStarted':
      return t('booking.timeline.guidedCheckoutHelp');
    case 'Alloggiati': {
      if (!data.alloggiatiStatus) return undefined;
      const status = getAlloggiatiStatusLabel(data.alloggiatiStatus, t);
      return state === 'Current' && data.deadlineAt ? t('booking.timeline.alloggiatiDeadline', { status, date: date(data.deadlineAt) }) : status;
    }
    case 'Cancelled': {
      const parts = [data.reason ? t(`booking.timeline.cancelReason.${data.reason}`) : '', data.note ? t('booking.timeline.cancelNote', { note: data.note }) : ''];
      return parts.filter(Boolean).join(' ') || undefined;
    }
    default:
      return undefined;
  }
}

export function timelineEventsOf(
  events: readonly BookingTimelineEvent[],
  t: TFunction,
  i18n: Pick<I18nInstance, 'exists' | 'language'>,
  currency: string,
  canOpenInterventions: boolean,
): TimelineEvent[] {
  return events.map((event, index) => ({
    id: `${index}-${event.kind}`,
    at: event.at,
    title: titleOf(event, t, i18n),
    description: descriptionOf(event, t, i18n.language, currency),
    actor: actorOf(event.data, t),
    href: canOpenInterventions && event.data.serviceRequestId ? interventionPath(event.data.serviceRequestId) : undefined,
    tone: toneOf(event),
    icon: ICONS[event.kind],
  }));
}
