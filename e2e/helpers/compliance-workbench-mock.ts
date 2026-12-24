import type { Page } from '@playwright/test';
import type { AlloggiatiSummaryDto } from '../../src/types/alloggiati.types';
import type { ObligationStatus, PropertyObligations } from '../../src/types/obligations.types';
import type { Ross1000Capacity, Ross1000Month, Ross1000MonthDay } from '../../src/types/ross1000.types';

const PROPERTY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa0';
export const WORKBENCH_MONTH = '2026-05';

export interface WorkbenchServer {
  sentDays: string[];
  sentBookings: string[];
}

const status = (state: ObligationStatus['state'], more: Partial<ObligationStatus> = {}): ObligationStatus => ({ state, count: 0, reason: null, period: null, dueAt: null, ...more });
const obligations: PropertyObligations[] = [
  { propertyId: PROPERTY_ID, propertyName: 'Villa Ulivo TEST', shortCode: null, city: 'Como', area: 'Italy', police: status('ToDo', { count: 2 }), istat: status('Problem', { count: 1, reason: 'credentials_refused' }), touristTax: status('Compliant'), cinCode: 'IT013075C2TEST01', cinStatus: 'Valid' },
  { propertyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', propertyName: 'Attico Duomo TEST', shortCode: null, city: 'Milano', area: 'Italy', police: status('Compliant'), istat: status('ToDo', { count: 1, period: '2026-04' }), touristTax: status('ToDo', { count: 1 }), cinCode: null, cinStatus: 'Missing' },
  { propertyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', propertyName: 'Casa Lugano TEST', shortCode: null, city: 'Lugano', area: 'Ticino', police: status('NothingDue'), istat: status('NotRequired'), touristTax: status('NotRequired'), cinCode: null, cinStatus: null },
];

const rooms = (occupiedRooms: number): Ross1000Capacity => ({ open: true, occupiedRooms, availableRooms: 6, availableBeds: 14 });
const day = (n: number, arrivals: number, present: number, occupied: number, state: Ross1000MonthDay['state'], more: Partial<Ross1000MonthDay> = {}): Ross1000MonthDay => ({
  day: `${WORKBENCH_MONTH}-${String(n).padStart(2, '0')}`, arrivals, departures: 0, present, capacity: rooms(occupied), capacityConfirmed: true, state, problem: null, hash: `h${n}`, accepted: 0, rejected: 0, ...more,
});

const booking = (n: number, guestName: string, guestCount: number, readyToSend: boolean, more: Partial<AlloggiatiSummaryDto> = {}): AlloggiatiSummaryDto => ({
  bookingId: `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb${n}`, guestName, propertyName: 'Villa Ulivo TEST', propertyId: PROPERTY_ID, bookingCode: `TEST${n}-TEST${n}`, guestCount, readyToSend,
  checkInDate: '2026-05-10T00:00:00Z', status: 'DaInviareManualmente', dataComplete: true, isOverdue: false, hoursUntilDeadline: 9, deadlineAt: '2026-05-11T12:00:00Z', isShortStay: false, ...more,
});

export async function mockComplianceWorkbench(page: Page): Promise<WorkbenchServer> {
  const server: WorkbenchServer = { sentDays: [], sentBookings: [] };
  const answer = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  const days = [day(9, 0, 0, 0, 'open'), day(8, 3, 9, 4, 'ready'), day(7, 0, 6, 3, 'ready', { capacityConfirmed: false }), day(6, 2, 6, 3, 'rejected', { rejected: 2 }), day(5, 4, 4, 2, 'accepted', { accepted: 4 })];
  const month: Ross1000Month = { month: WORKBENCH_MONTH, configured: true, canSend: true, credentialsUpdatedAt: '2026-04-20T10:00:00Z', days };

  await page.route('**/api/public/features', (route) => route.fulfill(answer({ complianceWorkbench: true })));
  await page.route('**/api/properties?**', (route) => route.fulfill(answer([{ id: PROPERTY_ID, name: 'Villa Ulivo TEST', city: 'Como', country: 'IT', comuneIstatCode: '013075', rentalMode: 'Short', status: 'Active', photos: [], amenities: [] }])));
  await page.route('**/api/compliance/properties', (route) => route.fulfill(answer(obligations)));
  await page.route('**/api/compliance/archive**', (route) => route.fulfill(answer({ items: [], page: 1, pageSize: 100, totalCount: 0 })));
  await page.route('**/api/alloggiati/summary**', (route) =>
    route.fulfill(answer([booking(1, 'Mario Rossi', 3, !server.sentBookings.length), booking(2, 'Anna Verdi', 1, !server.sentBookings.length), booking(3, 'John Test', 2, false, { dataComplete: false })])));
  await page.route('**/api/alloggiati/*/send', (route) => {
    server.sentBookings.push(new URL(route.request().url()).pathname.split('/').at(-2)!);
    return route.fulfill(answer({}));
  });
  await page.route('**/api/properties/*/ross1000/months/*', (route) => route.fulfill(answer(month)));
  await page.route('**/api/properties/*/ross1000/*/send', (route) => {
    const sent = days.find((candidate) => candidate.day === new URL(route.request().url()).pathname.split('/').at(-2))!;
    server.sentDays.push(sent.day);
    sent.state = 'accepted';
    sent.capacityConfirmed = true;
    return route.fulfill(answer({ state: 'accepted', hash: sent.hash, arrivals: sent.arrivals, departures: 0, accepted: sent.arrivals, rejected: 0, records: [] }));
  });
  return server;
}
