import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import en from '@/i18n/locales/en.json';
import itLocale from '@/i18n/locales/it.json';
import type { DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import type { StayTask } from '@/types/stay-journey.types';
import { buildTodoRows, type HomeRow } from '../lib/home-model';
import {
  balanceRows, buildWorkItems, isCheckInWork, groupWork, nextArrivalOf, plannerHrefOf, stayMoment, stayOf, stayTaskRows, workReason, workRows, workSubject,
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
      ['now', ['old']],
      ['today', ['arr', 'ActivateProperty']],
      ['later', ['req', 'later']],
    ]);
  });

  it('keeps undated messages and supplier payments separate even on arrival day', () => {
    const undated = [
      { id: 'message-arr', bookingId: 'arr', title: 'Rispondi', to: '/' },
      { id: 'pay', taskType: 'PayServiceRequest', title: 'Paga', to: '/' },
    ];
    expect(buildWorkItems(undated, today, calendar, NOW).map(item => item.group)).toEqual(['undated', 'undated']);
  });

  it('skips completed data collection without hiding pending identity checks or Alloggiati', () => {
    const arrival = stay('arr', { checkIn: { state: 'Completed', dataComplete: true } });
    const complete = { ...today, arrivals: { count: 1, items: [arrival] } };
    const base = { bookingId: 'arr', title: 'Test', to: '/' };
    const items = buildWorkItems([
      { ...base, id: 'data', taskType: 'CompleteGuestCheckIn' },
      { ...base, id: 'identity', identityPending: true, taskType: 'IdentityVerification' },
      { ...base, id: 'send', taskType: 'SendAlloggiati' },
      { ...base, id: 'done', done: true },
    ], complete, calendar, NOW);
    expect(items.map(item => item.row.id)).toEqual(['identity', 'send']);
    expect(items[0].group).toBe('now');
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

const stayTask = (overrides: Partial<StayTask>): StayTask => ({
  id: 'checkin:arr', type: 'checkin', bookingId: 'arr', bookingCode: 'TEST-arr', guestName: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTS', arrival: TODAY, dueAt: null, actor: 'Host', arrivalBlocked: false, text: 'Check-in da compilare', refId: null, canDecide: true,
  ...overrides,
});

describe('everything the old cards listed', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it('turns a balance of a stay of today into work, with the record action only for who may record it', () => {
    const owing: DashboardToday = {
      ...today,
      arrivals: { count: 1, items: [stay('arr', { payment: { toCollect: 80, currency: 'EUR', overdue: false } })] },
      departures: { count: 2, items: [
        stay('dep', { checkInDate: '2026-12-15', checkOutDate: TODAY, status: 'CheckedIn', payment: { toCollect: 120, currency: 'EUR', overdue: true } }),
        stay('gone', { checkInDate: '2026-12-15', checkOutDate: TODAY, status: 'CheckedOut', payment: { toCollect: 50, currency: 'EUR', overdue: true } }),
      ] },
    };
    const rows = balanceRows(owing, { propertyId: '', canRecord: true }, i18n.t, 'it');
    expect(rows.map((row) => row.id)).toEqual(['balance-dep', 'balance-arr']);
    expect(rows[0]).toMatchObject({ title: 'Saldo da incassare', taskType: 'CollectBalance', day: TODAY, note: { tone: 'danger', overdue: true } });
    expect(rows[0].action).toEqual({ kind: 'link', label: 'Registra incasso', to: '/app/short-rent/bookings/dep?tab=payment' });
    expect(workReason(rows[1], i18n.t)).toMatch(/^Il soggiorno non è ancora saldato\. Da incassare: 80,00\s€\.$/);
    expect(balanceRows(owing, { propertyId: '', canRecord: false }, i18n.t, 'it')[0].action).toBeUndefined();
    expect(balanceRows(owing, { propertyId: 'p9', canRecord: true }, i18n.t, 'it')).toEqual([]);

    const [item] = buildWorkItems(rows.slice(0, 1), owing, undefined, NOW);
    expect(item.group).toBe('now');
    expect(buildWorkItems(rows.slice(1), owing, undefined, NOW)[0].group).toBe('today');
  });

  it('gives the stay tasks the action of «Da fare oggi»: their panel, and the assignment flow for the cleaning', () => {
    const rows = stayTaskRows([stayTask({}), stayTask({ id: 'cleaning:arr', type: 'cleaning' }), stayTask({ id: 'identity:x', bookingId: 'x', propertyId: 'p2', type: 'identity' })], 'p1', i18n.t);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ title: 'Check-in online', stayTask: 'checkin', day: TODAY, property: { id: 'p1', name: 'VTS Villa Test' } });
    expect(rows[0].action).toEqual({ kind: 'task', label: 'Sollecita', type: 'checkin', bookingId: 'arr' });
    expect(rows[1].action).toEqual({ kind: 'link', label: 'Assegna', to: '/app/short-rent/interventions?bookingId=arr' });

    const onTheSpot = stayTaskRows([stayTask({ id: 'cleaning:arr', type: 'cleaning' })], 'p1', i18n.t, true);
    expect(onTheSpot[0].action).toEqual({ kind: 'cleaning', label: 'Assegna', bookingId: 'arr', to: '/app/short-rent/interventions?bookingId=arr' });

    const blocked = stayTaskRows([stayTask({ arrival: '2026-12-17', arrivalBlocked: true })], '', i18n.t);
    expect(blocked[0].note?.tone).toBe('danger');
    expect(buildWorkItems(blocked, today, undefined, NOW)[0].group).toBe('now');
  });

  it('lists each piece of work once: the stay task replaces the same to-do and the payment task the balance', () => {
    const todo: HomeRow[] = [
      { id: 'todo-1', title: 'Completa', to: '/', bookingId: 'arr', taskType: 'CompleteGuestCheckIn' },
      { id: 'todo-2', title: 'Alloggiati', to: '/', bookingId: 'other', taskType: 'SendAlloggiati' },
      { id: 'todo-3', title: 'Pagamento fallito', to: '/', bookingId: 'arr', taskType: 'ReviewFailedPayment' },
    ];
    const tasks = stayTaskRows([stayTask({}), stayTask({ id: 'payment:dep', type: 'payment', bookingId: 'dep' })], '', i18n.t);
    const balances: HomeRow[] = [
      { id: 'balance-dep', title: 'Saldo', to: '/', bookingId: 'dep' },
      { id: 'balance-arr', title: 'Saldo', to: '/', bookingId: 'arr' },
    ];
    expect(workRows(todo, tasks, balances).map((row) => row.id)).toEqual(['todo-2', 'todo-3', 'stay-checkin:arr', 'stay-payment:dep', 'balance-arr']);
  });

  it('knows the check-in work, from the server and from the stay journey', () => {
    const row = (extra: Partial<HomeRow>): HomeRow => ({ id: 'x', title: 'x', to: '/', ...extra });
    expect([
      row({ taskType: 'CompleteGuestCheckIn' }), row({ taskType: 'IdentityVerification' }), row({ stayTask: 'checkin' }), row({ stayTask: 'identity' }),
      row({ taskType: 'SendAlloggiati' }), row({ stayTask: 'cleaning' }),
    ].map((candidate) => isCheckInWork({ row: candidate }))).toEqual([true, true, true, true, false, false]);
  });

  it('says the time of the arrival when the booking has one, and only the day otherwise', () => {
    const arriving = stayOf('arr', today, {
      ...calendar,
      items: calendar.items.map((item) => (item.id === 'arr' ? { ...item, expectedArrivalTime: '15:30:00' } : item)),
    } as HostCalendarResponse)!;
    expect(arriving.arrivalTime).toBe('15:30');
    expect(stayMoment(arriving, TODAY, i18n.t, 'it')).toBe('arriva oggi alle 15:30');
    expect(stayMoment(stayOf('arr', today, calendar)!, TODAY, i18n.t, 'it')).toBe('arriva oggi');
    expect(stayMoment({ ...arriving, checkIn: '2026-12-15', checkOut: TODAY }, TODAY, i18n.t, 'it')).toBe('parte oggi');
  });
});

describe('texts of the work', () => {
  it.each(['work', 'week'] as const)('dashboard.%s has the same keys in Italian and English', (part) => {
    expect(keysOf(en.dashboard[part])).toEqual(keysOf(itLocale.dashboard[part]));
  });

  it('every action with a reason has its sentence in both languages', () => {
    expect(Object.keys(en.dashboard.work.reason).sort()).toEqual(Object.keys(itLocale.dashboard.work.reason).sort());
    expect(keysOf(en.calendarAgenda)).toEqual(keysOf(itLocale.calendarAgenda));
  });
});
