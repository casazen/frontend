import type { i18n as I18nInstance, TFunction } from 'i18next';
import { Ban, Brush, CalendarClock, CircleCheck, ClipboardList, Coins, CreditCard, Gift, Hourglass, House, IdCard, Inbox, LogIn, LogOut, Pencil, Plus, Receipt, Send, ShieldCheck, Sparkles, TriangleAlert, Undo2, Wrench, XCircle, type LucideIcon } from 'lucide-react';
import type { TimelineEvent, TimelineTone, TimelineTopic } from '@/components/shared/timeline/timeline';
import { getAlloggiatiStatusLabel, getBookingSourceLabel, getPaymentMethodLabel, getServiceCategoryLabel } from '@/lib/i18n-labels';
import { hostExtraStatus } from '@/features/guest-portal/guest-host-extra-model';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { ACTION_OUTCOME_KEYS, actionLabelKey, executionHeadline } from '@/lib/routine-model';
import { formatRomeDateTime, formatStayDate, romeDateOf } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { BookingTimelineChange, BookingTimelineEvent, BookingTimelineKind, DocumentType } from '@/types';

const ICONS: Record<BookingTimelineKind, LucideIcon> = {
  Created: Plus,
  RequestReceived: Inbox,
  GuestEmailPending: Hourglass,
  ApprovalPending: Hourglass,
  PaymentPending: Hourglass,
  HostConfirmationPending: Hourglass,
  PaymentReceived: CreditCard,
  Confirmed: CircleCheck,
  CheckInLinkSent: Send,
  GuestDocumentsReceived: IdCard,
  Arrived: LogIn,
  NoShowMarked: TriangleAlert,
  Alloggiati: ShieldCheck,
  CheckoutWizardStarted: ClipboardList,
  CheckedOut: LogOut,
  Cancelled: Ban,
  Refund: Coins,
  ServiceRequested: Wrench,
  ServiceAccepted: CircleCheck,
  ServiceDeclined: XCircle,
  ServiceProposed: CalendarClock,
  ServiceQuoted: Receipt,
  ServiceQuoteRejected: XCircle,
  ServiceQuoteWithdrawn: Undo2,
  ServiceStarted: Wrench,
  ServiceCompleted: CircleCheck,
  ServiceCancelled: XCircle,
  ServicePaid: Wrench,
  RoutineExecution: Sparkles,
  CleaningScheduled: Brush,
  PropertyReady: House,
  GuestExtraRequested: Gift,
  BookingModified: Pencil,
  GuestChangeRequested: CalendarClock,
  GuestChangeAccepted: CircleCheck,
  GuestChangeDeclined: XCircle,
  ChargeAdded: Receipt,
};

function topicOf(kind: BookingTimelineKind): TimelineTopic {
  switch (kind) {
    case 'PaymentReceived':
    case 'PaymentPending':
    case 'Refund':
    case 'ChargeAdded':
    case 'Confirmed':
    case 'PropertyReady':
      return 'money';
    case 'GuestEmailPending':
    case 'CheckInLinkSent':
    case 'GuestDocumentsReceived':
    case 'Arrived':
    case 'CheckedOut':
    case 'CheckoutWizardStarted':
      return 'guest';
    case 'Alloggiati':
    case 'NoShowMarked':
    case 'ApprovalPending':
    case 'HostConfirmationPending':
    case 'GuestChangeRequested':
      return 'compliance';
    case 'RoutineExecution':
    case 'GuestExtraRequested':
      return 'automation';
    case 'Cancelled':
    case 'GuestChangeDeclined':
      return 'cancellation';
    case 'Created':
    case 'RequestReceived':
    case 'BookingModified':
    case 'GuestChangeAccepted':
      return 'booking';
    default:
      return 'work';
  }
}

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

function actorOf({ kind, data }: Pick<BookingTimelineEvent, 'kind' | 'data'>, t: TFunction): string | undefined {
  const { actor, actorName, throughStripe, supplierName, routineName } = data;
  if (!actor) return undefined;
  if (actor === 'Host' && actorName?.trim()) return actorName.trim();
  if (actor === 'System' && throughStripe) return t('booking.timeline.actor.Stripe');
  if (actor === 'Supplier' && supplierName?.trim()) return supplierName.trim();
  if (actor === 'Routine' && kind !== 'RoutineExecution' && routineName?.trim()) return t('booking.timeline.namedRoutine', { name: routineName.trim() });
  return t(`booking.timeline.actor.${actor}`);
}

function serviceDetails({ data, kind }: Pick<BookingTimelineEvent, 'data' | 'kind'>, t: TFunction, language: string, currency: string): string | undefined {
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
  const amount = typeof data.amount === 'number' && kind === 'GuestExtraRequested' ? formatCurrency(data.amount, currency) : undefined;
  return [name || calendar, amount, supplier, when, extraStatus, data.agreedTime].filter(Boolean).join(' · ') || undefined;
}

function changeDetails(change: BookingTimelineChange, t: TFunction, language: string): string | undefined {
  const day = (value: string) => formatStayDate(value, language, { weekday: 'short', day: 'numeric', month: 'short' });
  return [
    change.checkIn && change.checkInWas ? t('booking.timeline.change.checkIn', { day: day(change.checkIn), was: day(change.checkInWas) }) : '',
    change.checkOut && change.checkOutWas ? t('booking.timeline.change.checkOut', { day: day(change.checkOut), was: day(change.checkOutWas) }) : '',
    change.guests != null && change.guestsWere != null ? t('booking.timeline.change.guests', { guests: change.guests, was: change.guestsWere }) : '',
    change.propertyChanged ? t('booking.timeline.change.property') : '',
  ].filter(Boolean).join(' · ') || undefined;
}

const DOCUMENT_KEYS: Readonly<Record<DocumentType, string>> = {
  Passport: 'booking.timeline.document.Passport',
  IdentityCard: 'booking.timeline.document.IdentityCard',
  DriversLicense: 'booking.timeline.document.DriversLicense',
  Other: 'booking.timeline.document.Other',
};

function documentDetails({ guest }: TimelineStay, { documentType, withSelfie }: BookingTimelineEvent['data'], t: TFunction): string | undefined {
  const received = [documentType ? t(DOCUMENT_KEYS[documentType]) : '', withSelfie ? t('booking.timeline.document.selfie') : ''].filter(Boolean);
  return [guest.name, received.join(` ${t('booking.timeline.document.and')} `)].filter(Boolean).join(' · ') || undefined;
}

function descriptionOf({ kind, state, data }: BookingTimelineEvent, stay: TimelineStay, t: TFunction, language: string, currency: string): string | undefined {
  const date = (instant: string) => formatRomeDateTime(instant, language);
  if (kind.startsWith('Service') || kind.startsWith('GuestExtra') || kind === 'CleaningScheduled') {
    return serviceDetails({ kind, data }, t, language, currency);
  }
  switch (kind) {
    case 'RoutineExecution': {
      const actions = data.routineActions?.map(action => {
        const label = actionLabelKey(action.type) ?? 'booking.timeline.routineAction';
        return [t(label), t(ACTION_OUTCOME_KEYS[action.outcome])].join(' · ');
      }).join('\n');
      const name = data.routineName?.trim();
      return name ? [t('booking.timeline.namedRoutine', { name }), actions].filter(Boolean).join(': ') : actions;
    }
    case 'BookingModified':
    case 'GuestChangeRequested':
    case 'GuestChangeAccepted':
    case 'GuestChangeDeclined':
      return data.change ? changeDetails(data.change, t, language) : undefined;
    case 'ChargeAdded':
      return [data.serviceName?.trim(), typeof data.amount === 'number' ? formatCurrency(data.amount, currency) : ''].filter(Boolean).join(' · ') || undefined;
    case 'Confirmed':
      return stay.channel || undefined;
    case 'GuestDocumentsReceived':
      return documentDetails(stay, data, t);
    case 'PropertyReady':
      return t('booking.timeline.propertyReadyHelp');
    case 'NoShowMarked':
      return t('booking.timeline.noShowHelp');
    case 'Created':
      if (data.externalCode?.trim()) return data.externalCode.trim();
      return data.source ? t('booking.timeline.source', { source: getBookingSourceLabel(data.source, t) }) : undefined;
    case 'RequestReceived':
      return data.source ? t('booking.timeline.source', { source: getBookingSourceLabel(data.source, t) }) : undefined;
    case 'GuestEmailPending':
      return data.expiresAt ? t('booking.timeline.expiresOn', { date: date(data.expiresAt) }) : undefined;
    case 'ApprovalPending':
      return data.expiresAt ? t('booking.list.respondBy', { date: date(data.expiresAt) }) : undefined;
    case 'PaymentReceived':
    case 'Refund': {
      const amount = typeof data.amount === 'number' ? formatCurrency(data.amount, currency) : '';
      if (kind === 'PaymentReceived' && amount && data.withPaymentLink) return t('booking.timeline.withPaymentLink', { amount });
      const method = kind === 'PaymentReceived' && data.method ? getPaymentMethodLabel(data.method, t) : '';
      return [amount, method].filter(Boolean).join(' · ') || undefined;
    }
    case 'CheckInLinkSent':
      return [
        stay.guest.email ? t('booking.timeline.emailTo', { email: stay.guest.email }) : '',
        data.linkState && (!stay.guest.email || data.linkState !== 'Sent') ? t(`booking.timeline.linkState.${data.linkState}`) : '',
      ].filter(Boolean).join(' · ') || undefined;
    case 'CheckoutWizardStarted':
      return t('booking.timeline.guidedCheckoutHelp');
    case 'Alloggiati': {
      if (!data.alloggiatiStatus) return undefined;
      const status = getAlloggiatiStatusLabel(data.alloggiatiStatus, t);
      return state === 'Current' && data.deadlineAt ? t('booking.timeline.alloggiatiDeadline', { status, date: formatRomeDateTime(data.deadlineAt, language, { day: '2-digit', month: '2-digit', year: 'numeric' }) }) : status;
    }
    case 'Cancelled': {
      const parts = [data.reason ? t(`booking.timeline.cancelReason.${data.reason}`) : '', data.note ? t('booking.timeline.cancelNote', { note: data.note }) : ''];
      return parts.filter(Boolean).join(' ') || undefined;
    }
    default:
      return undefined;
  }
}

/** The headline of the few entries the page of the booking leads with: what happened in one line, amount or name included. */
function headlineOf(event: BookingTimelineEvent, stay: TimelineStay, t: TFunction, currency: string): string | undefined {
  const { kind, data } = event;
  if (kind === 'PaymentReceived' && typeof data.amount === 'number') {
    const amount = formatCurrency(data.amount, currency);
    if (data.withPaymentLink) return t('booking.timeline.headline.paymentLink', { amount });
    return data.method ? t('booking.timeline.headline.paymentMethod', { amount, method: getPaymentMethodLabel(data.method, t) }) : t('booking.timeline.headline.payment', { amount });
  }
  if (kind === 'GuestDocumentsReceived' && stay.guest.name) return t('booking.timeline.headline.checkIn', { name: stay.guest.name });
  if (kind === 'Created' && stay.channel) return t('booking.timeline.headline.received', { channel: stay.channel });
  if (kind === 'ChargeAdded' && data.serviceName?.trim() && typeof data.amount === 'number') {
    return t('booking.timeline.headline.charge', { name: data.serviceName.trim(), amount: formatCurrency(data.amount, currency) });
  }
  return undefined;
}

export interface TimelineStay {
  channel?: string | null;
  guest: { name: string; email?: string | null };
}

export function timelineEventsOf(
  events: readonly BookingTimelineEvent[],
  stay: TimelineStay,
  t: TFunction,
  i18n: Pick<I18nInstance, 'exists' | 'language'>,
  currency: string,
  canOpenInterventions: boolean,
  brief = false,
): TimelineEvent[] {
  return events.map((event, index) => {
    const headline = brief ? headlineOf(event, stay, t, currency) : undefined;
    return {
    id: `${index}-${event.kind}`,
    at: event.at,
    title: headline ?? titleOf(event, t, i18n),
    description: headline ? undefined : descriptionOf(event, stay, t, i18n.language, currency),
    actor: actorOf(event, t),
    href: canOpenInterventions && event.data.serviceRequestId ? interventionPath(event.data.serviceRequestId) : undefined,
    linkLabel: t('booking.timeline.openIntervention'),
    tone: toneOf(event),
    topic: topicOf(event.kind),
    icon: ICONS[event.kind],
    };
  });
}
