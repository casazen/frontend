import type { Page } from '@playwright/test';
import type { HostCalendarItem, HostCalendarItemChannel, HostCalendarProperty } from '../../src/types/host-calendar.types';
import type { StayTask, StayTaskList } from '../../src/types/stay-journey.types';
import { addDays } from '../../src/lib/stay-dates';
import { buildCreatedProperty } from '../fixtures/properties.fixtures';
import { mockArrivalJourney } from './arrival-journey';
import { mockFeatureFlags, mockNewScreens, NEW_SCREENS } from './stay-journey-mock';
import { mockPropertiesApi } from './properties-api-mock';

/** The data of the boards 1-2 and 3 of the mockup: 22 test units in three groups, the week of 16-22 December 2026, today the 18th. */
export const MOCKUP_TODAY = '2026-12-18';
export const MOCKUP_START = '2026-12-16';

type Kind = 'conf' | 'pend' | 'ppay' | 'in' | 'out' | 'rev' | 'blk' | 'man' | 'own';
type Pay = 'Paid' | 'Partial' | 'None';
type Stay = [title: string, kind: Kind, channel: HostCalendarItemChannel | null, guests: number, pay: Pay | null, unread: number, from: number, to: number];
type Unit = [code: string, name: string, city: string, price: number, stays: Stay[]];

const GROUPS: { name: string; color: string; currency: string; units: Unit[] }[] = [
  { name: 'Valle', color: '#1a9a80', currency: 'CHF', units: [
    ['BLR', 'Baita Larice', 'St. Moritz', 320, [['Jonas Weber', 'conf', 'BookingCom', 4, 'Paid', 0, -2, 1], ['Léa Fontaine', 'conf', 'Airbnb', 2, 'Partial', 1, 2, 6]]],
    ['CAR', 'Chalet Arolla', 'Pontresina', 410, [['Famiglia Keller', 'in', 'Vrbo', 6, 'Paid', 0, -3, 3], ['Mia Schneider', 'pend', 'Direct', 2, 'None', 0, 4, 9]]],
    ['RCE', 'Rifugio Cembro', 'Celerina', 280, [['Manutenzione caldaia', 'man', null, 0, null, 0, 0, 2], ['Pieter de Vries', 'conf', 'BookingCom', 3, 'None', 2, 3, 6]]],
    ['MGE', 'Maso Genziana', 'Samedan', 260, [['Yuki Tanaka', 'ppay', 'Direct', 2, 'None', 0, 1, 4]]],
    ['SPZ', 'Stüa Pizzo', 'Sils', 300, [['settimana bianca', 'own', null, 0, null, 0, 2, 9]]],
    ['LFU', 'Loft Funivia', 'St. Moritz', 240, [['Elin Berg', 'conf', 'BookingCom', 2, 'Paid', 0, -1, 2], ['Hugo Laurent', 'conf', 'Airbnb', 3, 'Partial', 0, 2, 5]]],
    ['CAB', 'Casa Abete', 'Zuoz', 220, []],
  ] },
  { name: 'Lago', color: '#4a72e0', currency: 'EUR', units: [
    ['VUL', 'Villa Ulivo', 'Bellagio', 290, [['Greta Lindqvist', 'conf', 'BookingCom', 3, 'Partial', 1, 2, 5]]],
    ['DS2', 'Darsena 2', 'Bellagio', 180, [['Marco Bellini', 'out', 'Manual', 2, 'Paid', 0, -2, 0], ['Sara Conti', 'conf', 'Direct', 2, 'Paid', 0, 1, 3]]],
    ['TLA', 'Terrazza Lario', 'Varenna', 210, [['Vrbo', 'blk', 'Vrbo', 0, null, 0, 3, 5]]],
    ['CGL', 'Casa Glicine', 'Menaggio', 160, [['Priya Raman', 'rev', 'Expedia', 2, 'None', 0, 0, 4]]],
    ['LIM', 'Limonaia', 'Tremezzo', 230, [['Ana Ruiz', 'ppay', 'Direct', 4, 'None', 3, -1, 2], ['Noah Fischer', 'conf', 'BookingCom', 2, 'Partial', 0, 4, 8]]],
    ['RBA', 'Riva Bassa', 'Lenno', 150, []],
    ['TOR', 'Torretta', 'Varenna', 170, [['Lukas Brandt', 'conf', 'BookingCom', 2, 'Paid', 0, 2, 4], ['Irene Galli', 'conf', 'Manual', 2, 'None', 0, 3, 5]]],
    ['PT5', 'Pontile 5', 'Bellagio', 200, [['Ole Hansen', 'conf', 'Vrbo', 5, 'Paid', 0, 1, 6]]],
  ] },
  { name: 'Città', color: '#e2622d', currency: 'EUR', units: [
    ['LDU', 'Loft Duomo', 'Milano', 190, [['Chloé Martin', 'in', 'Airbnb', 2, 'Paid', 2, -1, 3], ['Daniel Novak', 'conf', 'BookingCom', 1, 'None', 0, 3, 5]]],
    ['BNA', 'Bilocale Navigli', 'Milano', 140, [['Stop vendite: lavori condominio', 'man', null, 0, null, 0, -2, 1], ['Rui Costa', 'pend', 'Direct', 2, 'None', 0, 2, 4]]],
    ['ABR', 'Attico Brera', 'Milano', 260, [['Isabelle Moreau', 'conf', 'Airbnb', 4, 'Partial', 0, 0, 6]]],
    ['SIS', 'Studio Isola', 'Milano', 110, [['Tom Becker', 'conf', 'Direct', 1, 'Paid', 0, 3, 6]]],
    ['CTO', 'Corte Tortona', 'Milano', 170, [['Wei Zhang', 'conf', 'BookingCom', 3, 'Paid', 0, -2, 2], ['Marta Lenz', 'conf', 'BookingCom', 2, 'Partial', 0, 4, 7]]],
    ['MSA', 'Mansarda Sarpi', 'Milano', 130, []],
    ['TPR', 'Trilocale Porta Romana', 'Milano', 200, [['Kofi Mensah', 'out', 'Manual', 2, 'Paid', 0, -3, 0], ['Lina Haddad', 'conf', 'Airbnb', 3, 'None', 0, 5, 9]]],
  ] },
];

const STATUS = { conf: 'Confirmed', pend: 'Pending', ppay: 'Pending', in: 'CheckedIn', out: 'CheckedOut', rev: 'Confirmed' } as const;
const at = (offset: number) => addDays(MOCKUP_START, offset);
const uuid = (n: number) => `cf000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const GRETA_ID = uuid(100);
export const TOM_ID = uuid(101);

function build() {
  const properties: HostCalendarProperty[] = [];
  const items: HostCalendarItem[] = [];
  const requests: Record<string, unknown>[] = [];
  const unread: { bookingId: string; unreadCount: number }[] = [];
  let n = 1000;
  GROUPS.forEach((group, g) => group.units.forEach(([code, name, city, price, stays], u) => {
    const propertyId = uuid((g + 1) * 200 + u);
    properties.push({
      id: propertyId, name, city, country: g === 0 ? 'CH' : 'IT', rentalMode: 'Short', status: 'Active', minNights: 2, baseRateCents: price * 100, weekendSurchargePercent: 15,
      cleaningFeeCents: 0, shortCode: code, plannerName: null, groupId: `TEST-G${g}`, currency: group.currency,
    });
    for (const [title, kind, channel, guests, pay, unreadCount, from, to] of stays) {
      const id = title === 'Greta Lindqvist' ? GRETA_ID : title === 'Tom Becker' ? TOM_ID : uuid(++n);
      const base = { id, propertyId, from: at(from), to: at(to) };
      if (kind === 'man' || kind === 'own') {
        items.push({ ...base, type: 'Block', reason: kind === 'own' ? 'Owner' : 'Maintenance', note: title });
        continue;
      }
      if (kind === 'blk') {
        items.push({ ...base, type: 'Ical', channel: channel ?? undefined });
        continue;
      }
      items.push({
        ...base, type: 'Booking', status: STATUS[kind], guestName: title, numberOfGuests: guests, channel: channel ?? undefined, paymentState: pay ?? undefined,
        ...(kind === 'pend' ? { onSiteRequestState: 'Pending' } : {}),
        ...(kind === 'rev' ? { otaReviewReason: 'MissingGuest' as never } : {}),
        ...(title === 'Greta Lindqvist' ? { arrivalBlocked: true, arrivalBlockedText: 'identità da verificare' } : {}),
      });
      if (unreadCount) unread.push({ bookingId: id, unreadCount });
      if (to >= 0 && to <= 6) {
        requests.push({
          id: uuid(++n), category: 'cleaning', serviceName: 'Pulizie', status: 'Accettato', propertyId, propertyName: name, bookingId: id,
          supplierName: 'Pulizie Alpina Test', scheduledStart: `${at(to)}T10:30:00Z`, scheduledEnd: `${at(to)}T12:00:00Z`,
        });
      }
    }
  }));
  return { properties, items, requests, unread };
}

const TASK_ROWS: [StayTask['type'], string, string, string, boolean][] = [
  ['conflict', 'Lukas Brandt', 'Torretta|TOR', '19–20 dic: due prenotazioni sulla stessa notte', false],
  ['payment', 'Ana Ruiz', 'Limonaia|LIM', '460,00 € da incassare dal 15 dic', false],
  ['identity', 'Greta Lindqvist', 'Villa Ulivo|VUL', 'identità da verificare, arriva oggi alle 17:30', true],
  ['alloggiati', 'Greta Lindqvist', 'Villa Ulivo|VUL', 'Da inviare entro sabato 19 dic alle 15:00', false],
  ['checkin', 'Isabelle Moreau', 'Attico Brera|ABR', '1 di 4 ospiti', false],
];

function tasks(): StayTaskList {
  return {
    from: MOCKUP_START, to: at(6), counts: { all: 5, me: 5, guest: 0, byType: {} },
    days: [{ day: MOCKUP_TODAY, tasks: TASK_ROWS.map(([type, guestName, place, text, arrivalBlocked], index) => ({
      id: `TEST-A${index}`, type, bookingId: GRETA_ID, bookingCode: 'TEST-24117', guestName, propertyId: uuid(400), propertyName: place.split('|')[0],
      propertyShortCode: place.split('|')[1], arrival: MOCKUP_TODAY, dueAt: null, actor: 'Host', arrivalBlocked, text, refId: null, canDecide: false,
    })) }],
  };
}

export async function mockMockupPlanner(page: Page, { channelAlert = false } = {}) {
  const { properties, items, requests, unread } = build();
  await page.clock.setFixedTime(new Date(`${MOCKUP_TODAY}T10:00:00+01:00`));
  await mockArrivalJourney(page);
  await mockPropertiesApi(page, properties.map((p) => buildCreatedProperty({ id: p.id, name: p.name, city: p.city, shortCode: p.shortCode })));
  await mockNewScreens(page);
  await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, plannerDragMove: true, octorateConnector: channelAlert });
  await page.route(/\/api\/stay-tasks(\?|$)/, (route) => route.fulfill({ json: tasks() }));
  await page.route(/\/api\/calendar(\?|$)/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: {
      timezone: 'Europe/Rome', utcOffsetMinutes: 60, today: MOCKUP_TODAY, from: query.get('from'), to: query.get('to'), propertiesTotal: properties.length, properties,
      groups: GROUPS.map((group, g) => ({ id: `TEST-G${g}`, name: group.name, color: group.color, sortOrder: g, propertyCount: group.units.length })), items,
    } });
  });
  await page.route(/\/api\/calendar\/days(\?|$)/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const days: string[] = [];
    for (let day = query.get('from') ?? MOCKUP_START; day <= (query.get('to') ?? at(6)); day = addDays(day, 1)) days.push(day);
    return route.fulfill({ json: { today: MOCKUP_TODAY, properties: properties.map((p) => ({
      propertyId: p.id, timezone: 'Europe/Rome', currency: p.currency, mirrored: false,
      days: days.map((date) => ({
        date, priceCents: p.baseRateCents, priceSource: 'Base', minNights: 2, closedToArrival: false, closedToDeparture: false, hasRule: false,
        taken: items.some((item) => item.propertyId === p.id && item.from <= date && date < item.to),
      })),
    })) } });
  });
  const pontile = properties.find((p) => p.shortCode === 'PT5')!;
  await page.route(/\/api\/calendar\/changes(\?|$)/, (route) => route.fulfill({ json: channelAlert ? [{
    id: uuid(900), kind: 'DayRules', state: 'Queued', requestedAt: `${MOCKUP_TODAY}T09:00:00Z`, nextAttemptAt: `${MOCKUP_TODAY}T09:10:00Z`, propertyCount: 1, dayCount: 1,
    quotaUnitsEstimated: 1, properties: [{ propertyId: pontile.id, state: 'Pending', chunkCount: 1, from: '2026-12-20', to: '2026-12-20' }],
  }] : [] }));
  await page.route(/\/api\/bookings\/[^/]+\/move-targets/, (route) => route.fulfill({ json: {
    movable: true, refusal: null, targets: properties.filter((p) => ['MSA', 'TOR'].includes(p.shortCode ?? '')).map((p) => ({ propertyId: p.id, name: p.name, available: p.shortCode === 'MSA', refusal: null })),
  } }));
  await page.route(/\/api\/service-requests(\?|$)/, (route) => route.fulfill({ json: { items: requests, total: requests.length, page: 1, pageSize: 100 } }));
  await page.route(/\/api\/messages\/unread(\?|$)/, (route) => route.fulfill({ json: { items: unread, total: unread.length } }));
  const isola = properties.find((p) => p.shortCode === 'SIS')!;
  await page.route(`**/api/bookings/${TOM_ID}`, (route) => route.fulfill({ json: {
    id: TOM_ID, bookingCode: 'TEST-24121', propertyId: isola.id, propertyName: isola.name, propertyShortCode: 'SIS', userId: 'demo-host',
    checkInDate: '2026-12-19', checkOutDate: '2026-12-22', numberOfGuests: 1, numberOfAdults: 1, numberOfChildren: 0, basePrice: 330, touristTax: 0, cleaningFee: 0,
    totalPrice: 330, currency: 'EUR', status: 'Confirmed', source: 'Direct', canEdit: { allowed: true }, changeOptions: { canChangeDates: true, canMoveUnit: true },
    guest: { firstName: 'Tom', lastName: 'Becker', email: 'tom.becker@example.com', country: 'DE' }, createdAt: '2026-11-01', updatedAt: '2026-11-01',
  } }));
  await page.route(`**/api/bookings/${GRETA_ID}`, (route) => route.fulfill({ json: {
    id: GRETA_ID, bookingCode: 'TEST-24117', externalCode: 'BK-TEST-4471902', propertyId: uuid(400), propertyName: 'Villa Ulivo', propertyShortCode: 'VUL', userId: 'demo-host',
    checkInDate: MOCKUP_TODAY, checkOutDate: '2026-12-21', numberOfGuests: 3, numberOfAdults: 3, numberOfChildren: 0, basePrice: 960, touristTax: 15, cleaningFee: 30,
    totalPrice: 1005, currency: 'EUR', status: 'Confirmed', source: 'BookingCom', expectedArrivalTime: '17:30',
    guest: { firstName: 'Greta', lastName: 'Lindqvist', email: 'greta.lindqvist@example.com', phone: '+46 70 000 00 00', country: 'SE' }, guestLanguage: { language: 'en', source: 'CheckIn' }, createdAt: '2026-11-01', updatedAt: '2026-11-01',
  } }));
  await page.route(`**/api/bookings/${GRETA_ID}/money`, (route) => route.fulfill({ json: {
    currency: 'EUR', total: 1005, collected: 30, toCollect: 975, toCollectFromGuest: 15, toCollectFromChannel: 960, collector: 'Channel', channelCommission: 157.44,
    expectedPayout: { amount: 802.56, expectedOn: '2026-12-22', source: 'Channel' },
    lines: [{ kind: 'TouristTax', label: 'Tassa di soggiorno', amount: 15, payer: 'Guest' }],
  } }));
  await page.route(`**/api/bookings/${GRETA_ID}/stay-journey`, (route) => route.fulfill({ json: {
    bookingId: GRETA_ID, arrivalBlocked: true, blockedReason: 'identity', blockedThresholdHours: 48, pendingDecisions: 1,
    nextAction: { step: 'identity', actor: 'Host', dueAt: `${MOCKUP_TODAY}T16:30:00Z`, text: 'Verifica il documento' },
    steps: [
      { key: 'payment', label: 'Pagamento', state: 'Done', actor: null, dueAt: null, text: 'dal canale', task: 'payment' },
      { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '1 di 3 ospiti registrati', task: 'checkin' },
      { key: 'identity', label: 'Identità', state: 'YourTurn', actor: 'Host', dueAt: null, text: 'tocca a te', task: 'identity' },
      { key: 'alloggiati', label: 'Alloggiati', state: 'YourTurn', actor: 'Host', dueAt: '2026-12-19T14:00:00Z', text: 'Da inviare', task: 'alloggiati' },
      { key: 'accessCode', label: "Codice d'accesso", state: 'Waiting', actor: null, dueAt: null, text: "dopo l'identità", task: null },
      { key: 'arrival', label: 'Arrivo', state: 'Scheduled', actor: null, dueAt: null, text: 'oggi 17:30', task: null },
      { key: 'cleaning', label: 'Pulizie', state: 'Scheduled', actor: 'Supplier', dueAt: null, text: 'lun 21 · 10:30', task: null },
      { key: 'departure', label: 'Partenza', state: 'Scheduled', actor: null, dueAt: null, text: 'lun 21 dic', task: null },
    ],
  } }));
}
