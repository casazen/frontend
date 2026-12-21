import { addDays } from '@/lib/stay-dates';
import type { HostExtraOrder } from './guest-host-extra-model';
import type { GuestSupplierOrder } from './guest-supplier-order-model';
import type { ExtrasKey } from './stay-extras-copy';
import { offerTotalCents, type GuestPublishedService, type GuestSupplierOffer } from './use-guest-supplier-catalog';

export type ExtraKind = 'host' | 'supplier';
export type ExtraMode = 'instant' | 'request' | 'quote' | 'view';
export type ExtraTone = 'orange' | 'blue' | 'green' | 'amber' | 'grey';
export type ExtraStage = 'sent' | 'pay' | 'processing' | 'done' | 'closed' | 'dispute';

export interface HostOffer {
  id: string;
  name: string;
  description: string;
  unitPrice: number;
  currency: string;
  byQuantity: boolean;
  requiresApproval: boolean;
}

export interface ExtraCard {
  key: string;
  kind: ExtraKind;
  id: string;
  name: string;
  summary: string | null;
  seller: string | null;
  category: string;
  photo: string | null;
  price: number | null;
  currency: string;
  mode: ExtraMode;
  byQuantity: boolean;
  /** The stay days the supplier can still take; absent when the agenda is not checked. */
  days?: readonly string[] | null;
}

export interface ExtraOrderView {
  key: string;
  kind: ExtraKind;
  id: string;
  name: string;
  quantity: number;
  seller: string | null;
  when: string | null;
  end: string | null;
  amount: number;
  currency: string;
  tone: ExtraTone;
  pill: ExtrasKey;
  stage: ExtraStage;
  action: 'pay' | 'authorize' | null;
  dueAt: string | null;
  steps: readonly ExtrasKey[] | null;
  reached: number;
  note: ExtrasKey | null;
}

export const HOUSE_CATEGORY = 'house';

export function hostCard(offer: HostOffer): ExtraCard {
  return {
    key: `host:${offer.id}`, kind: 'host', id: offer.id, name: offer.name, summary: offer.description || null, seller: null,
    category: HOUSE_CATEGORY, photo: null, price: offer.unitPrice, currency: offer.currency,
    mode: offer.requiresApproval ? 'request' : 'instant', byQuantity: offer.byQuantity,
  };
}

export function supplierCard(offer: GuestSupplierOffer, days: readonly string[] | null = null): ExtraCard {
  const cents = offerTotalCents(offer);
  return {
    key: `supplier:${offer.id}`, kind: 'supplier', id: offer.id, name: offer.serviceName, summary: offer.summary, seller: offer.supplierName,
    category: offer.category, photo: offer.photoUrl ?? null, price: cents === null ? null : cents / 100, currency: offer.currency ?? 'EUR',
    mode: cents === null ? 'quote' : 'request', byQuantity: false, days,
  };
}

export const unavailableInStay = (card: ExtraCard) => Array.isArray(card.days) && card.days.length === 0;

/** Services that cannot be booked in the stay go last, so the guest first sees what can be booked. */
export const bookableFirst = (cards: readonly ExtraCard[]) =>
  [...cards].sort((a, b) => Number(unavailableInStay(a)) - Number(unavailableInStay(b)));

export function publishedCard(service: GuestPublishedService): ExtraCard {
  return {
    key: `supplier:${service.id}`, kind: 'supplier', id: service.id, name: service.serviceName, summary: service.summary, seller: service.supplierName,
    category: service.category ?? 'other', photo: service.photoUrl ?? null, price: service.totalCents == null ? null : service.totalCents / 100,
    currency: service.currency ?? 'EUR', mode: 'view', byQuantity: false,
  };
}

/** The categories in the order they first appear, with the house extras first. */
export function categoriesOf(cards: readonly ExtraCard[]) {
  return [...new Set(cards.map((card) => card.category))]
    .sort((a, b) => Number(b === HOUSE_CATEGORY) - Number(a === HOUSE_CATEGORY));
}

const hostSteps = ['stepRequested', 'stepApproved', 'stepPayment', 'stepConfirmed'] as const;
const supplierSteps = ['stepRequested', 'stepCard', 'stepConfirmed', 'stepDone'] as const;

export function hostOrderView(order: HostExtraOrder, settling = false): ExtraOrderView {
  const base = {
    key: `host:${order.id}`, kind: 'host' as const, id: order.id, name: order.name, quantity: order.quantity, seller: null,
    when: null, end: null, amount: order.amount, currency: order.currency, dueAt: order.paymentDueAt ?? null,
    steps: null, reached: 0, note: null, action: null,
  };
  if (settling && (order.status === 'ReadyToPay' || order.status === 'AwaitingAuthorization')) {
    return { ...base, tone: 'blue', pill: 'pillProcessing', stage: 'processing', note: 'waitPayment' };
  }
  switch (order.status) {
    case 'Requested':
      return { ...base, tone: 'blue', pill: 'pillWaiting', stage: 'sent', note: order.cardHeld ? 'waitHostHeld' : 'waitHost' };
    case 'AwaitingAuthorization':
      // The card is only held here: the guest is charged if the host accepts, so this completes the request rather than paying it.
      return { ...base, tone: 'orange', pill: 'pillToComplete', stage: 'pay', action: 'authorize', note: 'cardHostNote' };
    case 'ReadyToPay':
      return { ...base, tone: 'orange', pill: 'pillToPay', stage: 'pay', action: 'pay',
        steps: order.paymentDueAt ? hostSteps : null, reached: 2 };
    case 'CapturePending':
      return { ...base, tone: 'blue', pill: 'pillProcessing', stage: 'processing', note: 'waitPayment' };
    case 'PendingBookingPayment':
      return { ...base, tone: 'green', pill: 'pillWithStay', stage: 'done' };
    case 'Paid':
    case 'Fulfilled':
      return { ...base, tone: 'green', pill: 'pillConfirmed', stage: 'done' };
    case 'Declined':
      return { ...base, tone: 'grey', pill: 'pillDeclined', stage: 'closed' };
    default:
      return { ...base, tone: 'grey', pill: 'pillCancelled', stage: 'closed' };
  }
}

export function supplierOrderView(order: GuestSupplierOrder): ExtraOrderView {
  const base = {
    key: `supplier:${order.id}`, kind: 'supplier' as const, id: order.id, name: order.serviceName, quantity: 1, seller: order.supplierName,
    when: order.requestedFor, end: order.scheduledEndUtc ?? null, amount: order.totalCents / 100, currency: order.currency ?? 'EUR',
    dueAt: null, steps: null, reached: 0, note: null, action: null,
  };
  switch (order.state) {
    case 'PendingQuote':
      return { ...base, tone: 'blue', pill: 'pillWaiting', stage: 'sent', note: 'waitQuote' };
    case 'Quoted':
    case 'PaymentActionRequired':
    case 'PaymentFailed':
      return { ...base, tone: 'orange', pill: 'pillToComplete', stage: 'pay', action: 'authorize', steps: supplierSteps, reached: 1 };
    case 'PaymentProcessing':
      return { ...base, tone: 'blue', pill: 'pillProcessing', stage: 'processing', note: 'waitPayment' };
    case 'Authorized':
    case 'CardSaved':
      return { ...base, tone: 'blue', pill: 'pillWaiting', stage: 'sent', note: 'waitSupplier' };
    case 'Accepted':
      return { ...base, tone: 'green', pill: 'pillConfirmed', stage: 'done' };
    case 'Completed':
    case 'Released':
    case 'Resolved':
      return { ...base, tone: 'green', pill: 'pillDone', stage: 'done' };
    case 'Disputed':
      return { ...base, tone: 'amber', pill: 'pillDispute', stage: 'dispute' };
    case 'Declined':
      return { ...base, tone: 'grey', pill: 'pillDeclined', stage: 'closed' };
    default:
      return { ...base, tone: 'grey', pill: 'pillCancelled', stage: 'closed' };
  }
}

const stageRank: Record<ExtraStage, number> = { pay: 0, processing: 1, sent: 1, dispute: 1, done: 2, closed: 3 };

/** What the guest has to act on first, then what is still moving, then the rest by date. */
export function sortOrders(orders: readonly ExtraOrderView[]) {
  return [...orders].sort((a, b) => stageRank[a.stage] - stageRank[b.stage]
    || (a.dueAt ?? a.when ?? '').localeCompare(b.dueAt ?? b.when ?? ''));
}

/** The order the banner asks to pay: an approved host extra before a card still to authorize. */
export function orderToPay(orders: readonly ExtraOrderView[]) {
  return orders.find((order) => order.action === 'pay' && order.dueAt) ?? orders.find((order) => order.action !== null);
}

/** The days a service can be booked: from today or the arrival, whichever comes later, to the departure. */
export function bookableDays(checkIn: string, checkOut: string, today: string, limit = 21) {
  const days: string[] = [];
  const end = checkOut.slice(0, 10);
  for (let day = checkIn.slice(0, 10) > today ? checkIn.slice(0, 10) : today; day && day <= end && days.length < limit; day = addDays(day, 1)) days.push(day);
  return days;
}

export function deadline(language: string, iso: string) {
  return new Date(iso).toLocaleString(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
}

/** A one-event calendar file for a booked service, in UTC so every calendar shows it at the right hour. */
export function calendarFile(id: string, name: string, start: string, end: string | null, location: string) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const escape = (value: string) => value.replace(/[\\;,]/g, (match) => `\\${match}`).replace(/\r?\n/g, '\\n');
  const finish = end ?? new Date(Date.parse(start) + 3_600_000).toISOString();
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CasaZen//Guest portal//EN', 'BEGIN:VEVENT',
    `UID:${id}@casazen`, `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(finish)}`, `SUMMARY:${escape(name)}`, `LOCATION:${escape(location)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export interface CartLine {
  order: HostExtraOrder;
  photo: string | null;
  /** Only an extra bought directly changes quantity: an approved one keeps what the host approved. */
  byQuantity: boolean;
  approved: boolean;
}

/** The house extras waiting in the cart, the approved ones first because their deadline runs. */
export function cartLines(orders: readonly HostExtraOrder[], cards: readonly ExtraCard[], isSettling: (id: string) => boolean): CartLine[] {
  return orders
    .filter((order) => order.inCart && order.status === 'ReadyToPay' && !isSettling(order.id))
    .map((order) => {
      const card = cards.find((item) => item.kind === 'host' && item.id === order.extraId);
      const approved = Boolean(order.paymentDueAt);
      return { order, photo: card?.photo ?? null, byQuantity: !approved && Boolean(card?.byQuantity), approved };
    })
    .sort((a, b) => Number(b.approved) - Number(a.approved) || (a.order.paymentDueAt ?? '').localeCompare(b.order.paymentDueAt ?? ''));
}

export const cartTotal = (lines: readonly CartLine[]) => Math.round(lines.reduce((sum, line) => sum + line.order.amount, 0) * 100) / 100;

/** The earliest deadline among the approved extras in the cart: paying the cart after it loses them. */
export const cartDeadline = (lines: readonly CartLine[]) =>
  lines.map((line) => line.order.paymentDueAt).filter((due): due is string => Boolean(due)).sort()[0] ?? null;

/** What the guest has bought, as soon as the payment is submitted: confirmed services and those whose payment is being recorded. */
export function boughtServices(hostOrders: readonly HostExtraOrder[], supplierOrders: readonly GuestSupplierOrder[]) {
  return [...hostOrders.map((order) => hostOrderView(order)), ...supplierOrders.map(supplierOrderView)]
    .filter((order) => order.stage === 'done' || (order.stage === 'processing' && order.kind === 'host'))
    .sort((a, b) => (a.when ?? '').localeCompare(b.when ?? ''));
}
