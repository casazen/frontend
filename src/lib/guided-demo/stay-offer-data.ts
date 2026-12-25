import { bookingNights, stayDateOf } from '@/features/bookings/lib/booking-price';
import { addDays } from '@/lib/stay-dates';
import type { Booking } from '@/types';
import type { BookingListItem } from '@/types/booking.types';
import type { HostStayChangeState, StayOffer } from '@/types/stay-change.types';
import { SAMPLE_BOOKING_ID, sampleBooking } from './scenario';

export const OFFER_BOOKING_ID = 'cf000000-0000-4000-8000-000000000011';
const OFFER_ID = 'cf000000-0000-4000-8000-000000000012';
export const ACCEPTED_BOOKING_ID = 'cf000000-0000-4000-8000-000000000013';
const NIGHT = 180;

function directBooking(day: string, { id, bookingCode, name, inDays, nights }: { id: string; bookingCode: string; name: string; inDays: number; nights: number }): Booking {
  const arrival = addDays(day, inDays);
  return {
    ...sampleBooking(day), id, bookingCode, source: 'Direct', numberOfGuests: 2, agreedCheckInTime: null,
    checkInDate: arrival, checkOutDate: addDays(arrival, nights), totalPrice: nights * NIGHT,
    guest: { firstName: name, lastName: '(TEST)', email: `${name.toLowerCase()}@example.com`, country: 'IT', phone: '' },
  };
}

/** Two stays booked on the site of the host: an agent offered one more night to both guests, and only the second has answered. */
export const directBookings = (day: string): [offered: Booking, accepted: Booking] => [
  directBooking(day, { id: OFFER_BOOKING_ID, bookingCode: 'DEMOT-00002', name: 'Greta', inDays: 5, nights: 3 }),
  directBooking(day, { id: ACCEPTED_BOOKING_ID, bookingCode: 'DEMOT-00003', name: 'Nora', inDays: 12, nights: 4 }),
];

export const offerAcceptedAt = (day: string): string => `${addDays(day, -1)}T16:20:00Z`;

function acceptedState(day: string): HostStayChangeState {
  const [, { checkInDate: checkIn, checkOutDate: checkOut, totalPrice: total, currency }] = directBookings(day);
  return { pending: null, offer: null, lastOffer: { id: 'cf000000-0000-4000-8000-000000000014', status: 'accepted', closedAt: offerAcceptedAt(day), checkIn, checkOut, total, currency } };
}

function openOffer(day: string, now: Date): StayOffer {
  const [stay] = directBookings(day);
  return {
    id: OFFER_ID, arrival: stay.checkInDate, departure: addDays(stay.checkOutDate, 1), adults: 2, children: 0,
    previousTotal: stay.totalPrice, newTotal: stay.totalPrice + NIGHT, currency: stay.currency, expiresAt: new Date(now.getTime() + 20 * 60 * 60 * 1000).toISOString(),
  };
}

export const demoBookings = (day: string): BookingListItem[] => [
  { ...sampleBooking(day), bookingCode: 'DEMOT-00001', channel: 'Manual', paymentState: 'None' },
  ...directBookings(day).map((booking): BookingListItem => ({ ...booking, bookingCode: booking.bookingCode ?? '', channel: 'Direct', paymentState: 'Paid' })),
];

let kept: { day: string; state: HostStayChangeState } | null = null;

export function forgetDemoOffer(): void {
  kept = null;
}

function offerState(day: string): HostStayChangeState {
  if (kept?.day !== day) kept = { day, state: { pending: null, offer: openOffer(day, new Date()), lastOffer: null } };
  return kept.state;
}

function withdraw(day: string): void {
  const { offer } = offerState(day);
  if (!offer) return;
  const { id, arrival: checkIn, departure: checkOut, newTotal: total, currency } = offer;
  kept = { day, state: { pending: null, offer: null, lastOffer: { id, status: 'withdrawn', closedAt: new Date().toISOString(), checkIn, checkOut, total, currency } } };
}

type Cell = readonly [label: string, value: (booking: BookingListItem) => string | number];

const ARRIVAL: Cell = ['Arrivo', ({ checkInDate }) => stayDateOf(checkInDate)];
const DEPARTURE: Cell = ['Partenza', ({ checkOutDate }) => stayDateOf(checkOutDate)];
const CSV_CELLS: Readonly<Record<string, readonly Cell[]>> = {
  code: [['Codice', ({ bookingCode }) => bookingCode]],
  guest: [['Ospite', ({ guest }) => `${guest.firstName} ${guest.lastName}`], ['Casa', ({ propertyName }) => propertyName ?? '']],
  email: [['Email dell’ospite', ({ guest }) => guest.email]],
  dates: [ARRIVAL, DEPARTURE, ['Notti', bookingNights]],
  checkIn: [ARRIVAL],
  checkOut: [DEPARTURE],
  guests: [['Ospiti', ({ numberOfGuests }) => numberOfGuests]],
  channel: [['Canale', ({ channel }) => (channel === 'Direct' ? 'Diretto' : 'Inserita a mano')]],
  status: [['Stato', () => 'Confermata']],
  total: [['Totale', ({ totalPrice }) => `${totalPrice},00`], ['Valuta', ({ currency }) => currency]],
  payment: [['Pagamento', ({ paymentState }) => (paymentState === 'Paid' ? 'Incassato' : 'Non incassato')], ['Pagato', ({ paymentState, totalPrice }) => (paymentState === 'Paid' ? `${totalPrice},00` : '0,00')]],
};

function bookingsFile(day: string, columns: string | undefined): Blob {
  const cells = [...new Set((columns?.split(',') ?? Object.keys(CSV_CELLS)).flatMap((column) => CSV_CELLS[column] ?? []))];
  const lines = [cells.map(([label]) => label), ...demoBookings(day).map((booking) => cells.map(([, value]) => value(booking)))];
  return new Blob([`\uFEFF${lines.map((line) => line.join(';')).join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' });
}

/** What the visitor does with the offer lasts until the page is loaded again, and never leaves the browser. */
export function answerDemoOffer({ method, path, params }: { method: string; path: string; params: Record<string, string> }, day: string): { status: number; data?: unknown } | null {
  if (method === 'get' && path === '/bookings/export') return { status: 200, data: bookingsFile(day, params.columns) };
  if (method === 'get' && path === `/bookings/${SAMPLE_BOOKING_ID}/guest-stay-change`) return { status: 200, data: { pending: null, offer: null, lastOffer: null } satisfies HostStayChangeState };
  if (method === 'get' && path === `/bookings/${ACCEPTED_BOOKING_ID}/guest-stay-change`) return { status: 200, data: acceptedState(day) };
  const offers = `/bookings/${OFFER_BOOKING_ID}/guest-stay-change`;
  if (method === 'get' && path === offers) return { status: 200, data: offerState(day) };
  if (method === 'post' && path === `${offers}/offer/${OFFER_ID}/withdraw`) {
    withdraw(day);
    return { status: 204 };
  }
  return null;
}
