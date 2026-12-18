import type { Page } from '@playwright/test';
import { addDays, todayInRome } from '../../src/lib/stay-dates';
import type { BookingMoney } from '../../src/types/booking-workspace.types';
import type { CheckinQueue } from '../../src/types/checkin-queue.types';
import type { SettingsSections } from '../../src/types/settings-center.types';
import type { StayJourney, StayTaskList } from '../../src/types/stay-journey.types';
import { bookingId, guestName, property } from './arrival-journey';

export const NEW_SCREENS = {
  unifiedNavigation: true, bookingWorkspace: true, stayJourney: true, checkinQueue: true, plannerCompact: true,
};

export async function mockFeatureFlags(page: Page, flags: Record<string, boolean> = NEW_SCREENS) {
  await page.route('**/api/public/features', (route) => route.fulfill({ json: flags }));
}

export function demoMoney(): BookingMoney {
  return {
    currency: 'EUR', total: 180, collected: 0, toCollect: 180, toCollectFromGuest: 180, toCollectFromChannel: 0, collector: 'Host',
    channelCommission: null, expectedPayout: null,
    lines: [{ kind: 'Stay', label: 'Soggiorno', amount: 180, payer: 'Guest' }],
  };
}

export function demoJourney(): StayJourney {
  const today = todayInRome();
  return {
    bookingId, arrivalBlocked: true, blockedReason: 'checkin', blockedThresholdHours: 48,
    nextAction: { step: 'checkin', actor: 'Guest', dueAt: `${today}T12:00:00Z`, text: "L'ospite deve completare il check-in online" },
    pendingDecisions: 1,
    steps: [
      { key: 'payment', label: 'Pagamento', state: 'InProgress', actor: 'Host', dueAt: null, text: '180 € da incassare', task: 'payment' },
      { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '1 di 2 ospiti', task: 'checkin' },
      { key: 'identity', label: 'Identità', state: 'Waiting', actor: null, dueAt: null, text: 'dopo il check-in', task: null },
      { key: 'alloggiati', label: 'Alloggiati', state: 'Waiting', actor: null, dueAt: null, text: 'attende i dati', task: null },
      { key: 'accessCode', label: "Codice d'accesso", state: 'Waiting', actor: null, dueAt: null, text: "dopo l'identità", task: null },
      { key: 'arrival', label: 'Arrivo', state: 'Scheduled', actor: null, dueAt: null, text: 'oggi', task: null },
      { key: 'cleaning', label: 'Pulizie', state: 'Scheduled', actor: 'Supplier', dueAt: null, text: 'alla partenza', task: null },
      { key: 'departure', label: 'Partenza', state: 'Scheduled', actor: null, dueAt: null, text: addDays(today, 3), task: null },
    ],
  };
}

export function demoTasks(): StayTaskList {
  const today = todayInRome();
  const base = {
    bookingId, bookingCode: 'TEST-00042', guestName, propertyId: property.id, propertyName: property.name, propertyShortCode: 'CDP',
    arrival: today, arrivalBlocked: true, refId: null, canDecide: true,
  };
  return {
    from: today, to: addDays(today, 6),
    counts: { all: 2, me: 1, guest: 1, byType: { checkin: 1, payment: 1 } },
    days: [{ day: today, tasks: [
      { ...base, id: 'TEST-T1', type: 'payment', dueAt: `${today}T10:00:00Z`, actor: 'Host', text: '180 € da incassare prima dell\'arrivo' },
      { ...base, id: 'TEST-T2', type: 'checkin', dueAt: `${today}T12:00:00Z`, actor: 'Guest', text: 'Check-in online: 1 di 2 ospiti' },
    ] }],
  };
}

export function demoQueue(): CheckinQueue {
  const today = todayInRome();
  return {
    counts: { toVerify: 1, awaitingGuest: 1, ready: 3, closed: 0 }, page: 1, pageSize: 50, totalCount: 1,
    items: [{
      bookingId, bookingCode: 'TEST-00042', guestName, guestsExpected: 2, guestsCompleted: 2, propertyId: property.id, propertyName: property.name,
      propertyShortCode: 'CDP', arrival: today, departure: addDays(today, 3), arrivalAt: `${today}T16:00:00Z`, decideBy: `${today}T14:00:00Z`,
      arrivalBlocked: true, nextReminderAt: null, lastReminderAt: null, timezone: 'Europe/Rome', caseKind: 'Verification',
      caseReason: { code: 'document_unreadable', text: 'DOCUMENTO DI TEST poco leggibile' },
      steps: [
        { key: 'checkin', label: 'Check-in', state: 'Done', text: '2 di 2' },
        { key: 'identity', label: 'Identità', state: 'YourTurn', text: 'da verificare' },
        { key: 'alloggiati', label: 'Alloggiati', state: 'Waiting', text: 'attende i dati' },
        { key: 'accessCode', label: 'Codice', state: 'Waiting', text: "dopo l'identità" },
      ],
    }],
  };
}

export function demoSections(): SettingsSections {
  return { isBillingAdmin: true, sections: [] };
}

export async function mockNewScreens(page: Page) {
  await mockFeatureFlags(page);
  await page.route(`**/api/bookings/${bookingId}/money`, (route) => route.fulfill({ json: demoMoney() }));
  await page.route(`**/api/bookings/${bookingId}/stay-journey`, (route) => route.fulfill({ json: demoJourney() }));
  await page.route(`**/api/bookings/${bookingId}/notes`, (route) => route.fulfill({ json: [] }));
  await page.route(/\/api\/stay-tasks(\?|$)/, (route) => route.fulfill({ json: demoTasks() }));
  await page.route(/\/api\/checkin-queue(\?|$)/, (route) => route.fulfill({ json: demoQueue() }));
  await page.route('**/api/settings/sections', (route) => route.fulfill({ json: demoSections() }));
}

export async function mockPlanner(page: Page) {
  const today = todayInRome();
  const start = addDays(today, -2);
  const props = [
    { id: property.id, name: property.name, city: 'Roma', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 12000, weekendSurchargePercent: 0, cleaningFeeCents: 0,
      shortCode: 'CDP', plannerName: 'Porto 1', groupId: 'TEST-G1', currency: 'EUR' },
    { id: 'cf000000-0000-4000-8000-0000000000a2', name: 'Chalet di prova', city: 'Lugano', rentalMode: 'Short', status: 'Active', minNights: 2, baseRateCents: 20000, weekendSurchargePercent: 0, cleaningFeeCents: 0,
      shortCode: 'CHP', plannerName: null, groupId: 'TEST-G2', currency: 'CHF' },
  ];
  await page.route(/\/api\/calendar(\?|$)/, (route) => route.fulfill({ json: {
    timezone: 'Europe/Rome', utcOffsetMinutes: 60, today, from: start, to: addDays(start, 13), propertiesTotal: 2, properties: props,
    groups: [
      { id: 'TEST-G1', name: 'Mare', color: '#2b6cb0', sortOrder: 1, propertyCount: 1 },
      { id: 'TEST-G2', name: 'Montagna', color: '#2f855a', sortOrder: 2, propertyCount: 1 },
    ],
    items: [
      { type: 'Booking', id: bookingId, propertyId: property.id, from: today, to: addDays(today, 3), status: 'Confirmed', guestName, numberOfGuests: 2, channel: 'Direct', paymentState: 'Partial', arrivalBlocked: true, arrivalBlockedText: 'Check-in online incompleto' },
      { type: 'Booking', id: 'cf000000-0000-4000-8000-0000000000b2', propertyId: property.id, from: addDays(today, -3), to: today, status: 'CheckedIn', guestName: 'Ada Test', numberOfGuests: 1, channel: 'Airbnb', paymentState: 'Paid' },
      { type: 'Booking', id: 'cf000000-0000-4000-8000-0000000000b3', propertyId: props[1].id, from: addDays(today, 1), to: addDays(today, 6), status: 'Confirmed', guestName: 'Luca Prova', numberOfGuests: 4, channel: 'BookingCom', paymentState: 'None' },
    ],
  } }));
}
