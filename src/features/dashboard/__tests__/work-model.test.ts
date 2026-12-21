import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import en from '@/i18n/locales/en.json';
import itLocale from '@/i18n/locales/it.json';
import type { DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { buildTodoRows, type HomeRow } from '../lib/home-model';
import {
  buildWorkItems, groupWork, nextArrivalOf, plannerHrefOf, stayOf, workReason, workSubject,
} from '../lib/work-model';

const TODAY = '2026-12-18';
const NOW = new Date('2026-12-18T08:00:00Z');

function stay(id: string, extra: Partial<DashboardTodayStay> = {}): DashboardTodayStay {
  return {
    bookingId: id, bookingCode: `TEST-${id}`, propertyId: 'p1', propertyName: 'Villa Test', guestName: `Ospite ${id}`, numberOfGuests: 2,
    checkInDate: TODAY, checkOutDate: '2026-12-21', status: 'Confirmed', checkIn: null, cleaning: null, ...extra,
  };
}

const today: DashboardToday = {
  today: TODAY,
  arrivals: { count: 1, items: [stay('arr')] },
  departures: { count: 1, items: [stay('dep', { checkInDate: '2026-12-15', checkOutDate: TODAY })] },
  approvals: { count: 1, items: [{ bookingId: 'req', propertyId: 'p2', propertyName: 'Chalet Test', numberOfGuests: 3, checkInDate: '2026-12-19', checkOutDate: '2026-12-23', respondBy: '2026-12-19T11:00:00Z' }] },
  todo: {
    count: 5,
    items: [
      { action: 'SendAlloggiati', priority: 3, dueAt: '2026-12-20T09:00:00Z', label: 'Moreau Test', propertyId: 'p3', propertyName: 'Torre Test', bookingId: 'later', serviceRequestId: null, missing: [] },
      { action: 'RespondToRequest', priority: 1, dueAt: null, label: 'Ferri Test', propertyId: 'p2', propertyName: 'Chalet Test', bookingId: 'req', serviceRequestId: null, missing: [] },
      { action: 'CompleteGuestCheckIn', priority: 2, dueAt: '2026-12-18T16:30:00Z', label: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test', bookingId: 'arr', serviceRequestId: null, missing: [] },
      { action: 'ReviewFailedPayment', priority: 2, dueAt: '2026-12-17T09:00:00Z', label: 'Ospite old', propertyId: 'p3', propertyName: 'Torre Test', bookingId: 'old', serviceRequestId: null, missing: [] },
      { action: 'ActivateProperty', priority: 9, dueAt: '2026-12-18T20:00:00Z', label: 'Casa nuova', propertyId: 'p4', propertyName: 'Casa nuova', bookingId: null, serviceRequestId: null, missing: [] },
    ],
  },
  services: { count: 0, items: [] },
};

const calendar = {
  today: TODAY, from: TODAY, to: '2026-12-24', timezone: 'Europe/Rome', utcOffsetMinutes: 60, propertiesTotal: 2,
  properties: [
    { id: 'p1', name: 'Villa Test', shortCode: 'VTS', city: 'Como', rentalMode: 'Short', status: 'Active', minNights: null, baseRateCents: 0, weekendSurchargePercent: 0, cleaningFeeCents: 0 },
    { id: 'p2', name: 'Chalet Test', shortCode: 'CTS', city: 'Arolla', rentalMode: 'Short', status: 'Active', minNights: null, baseRateCents: 0, weekendSurchargePercent: 0, cleaningFeeCents: 0 },
  ],
  items: [
    { type: 'Booking', id: 'req', propertyId: 'p2', from: '2026-12-19', to: '2026-12-23', status: 'Pending', guestName: 'Ferri Test', bookingCode: 'TEST-REQ', channel: 'BookingCom' },
    { type: 'Booking', id: 'arr', propertyId: 'p1', from: TODAY, to: '2026-12-21', status: 'Confirmed', guestName: 'Ospite arr', paymentState: 'Paid', channel: 'Airbnb' },
    { type: 'Booking', id: 'next', propertyId: 'p1', from: '2026-12-22', to: '2026-12-24', status: 'Confirmed', guestName: 'Dopo Test', bookingCode: 'TEST-NEXT' },
  ],
} as HostCalendarResponse;

let rows: HomeRow[];

describe('«Su cosa lavorare»', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
    rows = buildTodoRows(today, [], { propertyId: '', canWrite: true, hasPermission: () => true }, { t: i18n.t, locale: 'it' }, NOW);
  });

  it('buildWorkItems_GroupsByUrgencyAndOrdersByDeadlineThenPriority', () => {
    const groups = groupWork(buildWorkItems(rows, today, calendar, NOW));

    expect(groups.map(({ group, items }) => [group, items.map((item) => item.bookingId ?? item.row.taskType)])).toEqual([
      ['now', ['old', 'arr']],
      ['today', ['ActivateProperty']],
      ['later', ['req', 'later']],
    ]);
  });

  it('buildWorkItems_JoinsTheStayOfTodayAndTheBookingsOfTheWeek', () => {
    const items = buildWorkItems(rows, today, calendar, NOW);
    const arrival = items.find((item) => item.bookingId === 'arr');
    const request = items.find((item) => item.bookingId === 'req');

    expect(arrival?.stay).toMatchObject({ bookingCode: 'TEST-arr', channel: 'Airbnb', paymentState: 'Paid', checkIn: TODAY });
    expect(request?.propertyId).toBe('p2');
    expect(workSubject(arrival!, TODAY, calendar, i18n.t, 'it')).toBe('VTS Villa Test · Ospite arr · TEST-arr · arriva oggi');
    expect(workSubject(request!, TODAY, calendar, i18n.t, 'it')).toBe('CTS Chalet Test · Ferri Test · TEST-REQ · arriva domani');
  });

  it('workReason_SaysTheFactOfTheActionAndItsDeadline', () => {
    const byAction = (action: string) => rows.find((row) => row.taskType === action)!;

    expect(workReason(byAction('CompleteGuestCheckIn'), i18n.t)).toBe("Servono i dati dell'ospite per la schedina Alloggiati. Entro oggi alle 17:30");
    expect(workReason(byAction('ActivateProperty'), i18n.t)).toBe('Entro oggi alle 21:00');
  });

  it('nextArrivalOf_FindsTheFirstArrivalAfterTheStay', () => {
    expect(nextArrivalOf('p1', '2026-12-21', 'arr', calendar)?.bookingCode).toBe('TEST-NEXT');
    expect(nextArrivalOf('p2', '2026-12-23', 'req', calendar)).toBeUndefined();
    expect(stayOf('missing', today, calendar)).toBeUndefined();
  });

  it('plannerHrefOf_OpensThePlannerOnTheDayWithTheBooking', () => {
    expect(plannerHrefOf('2026-12-19', 'req')).toBe('/app/short-rent/bookings/calendar?view=timeline&from=2026-12-19&focus=req');
    expect(plannerHrefOf(TODAY, null, 'p4')).toBe('/app/short-rent/bookings/calendar?view=timeline&from=2026-12-18&propertyId=p4');
  });
});

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keysOf(child, prefix ? `${prefix}.${key}` : key)).sort();
}

describe('texts of the work', () => {
  it.each(['work', 'week'] as const)('dashboard.%s has the same keys in Italian and English', (part) => {
    expect(keysOf(en.dashboard[part])).toEqual(keysOf(itLocale.dashboard[part]));
  });

  it('every action with a reason has its sentence in both languages', () => {
    expect(Object.keys(en.dashboard.work.reason).sort()).toEqual(Object.keys(itLocale.dashboard.work.reason).sort());
    expect(keysOf(en.calendarAgenda)).toEqual(keysOf(itLocale.calendarAgenda));
  });
});
