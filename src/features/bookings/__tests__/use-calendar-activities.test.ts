import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { ServiceRequest } from '@/types/service-request';
import type { DashboardToday } from '@/types/dashboard.types';
import { calendarActivities, loadCalendarRequests, workActivities } from '../use-calendar-activities';

const range = { from: '2026-10-09', to: '2026-10-09' };
const scheduled = {
  id: 'c1', category: 'cleaning', propertyId: 'p', status: 'PresoInCarico', bookingId: 'stay',
  scheduledStart: '2026-10-08T22:15:00Z', scheduledEnd: '2026-10-09T00:00:00Z',
} as ServiceRequest;
const guest = {
  id: 'order', serviceName: 'Transfer', supplierName: 'Taxi', bookingId: 'stay', state: 'Accepted',
  propertyId: 'p', propertyName: 'Casa', requestedFor: '2026-10-09T10:30:00Z',
};

describe('calendar activities', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows only scheduled activities and links to the intervention or the guest order', () => {
    const rows = calendarActivities(range, [
      scheduled, { ...scheduled, id: 'repair', category: 'plumbing', scheduledStart: '2026-10-09T13:00:00Z', scheduledEnd: null },
      { ...scheduled, status: 'Annullato' }, { ...scheduled, status: 'Rifiutato' }, { ...scheduled, scheduledStart: null },
    ], [guest, { ...guest, state: 'Quoted' }, { ...guest, state: 'Declined' }], i18n.t, 'it');
    expect(rows).toMatchObject([
      { id: 'c1', kind: 'cleaning', date: range.from, startTime: '00:15', endTime: '02:00', href: '/app/short-rent/interventions/c1' },
      { kind: 'guest', startTime: '12:30', href: '/app/short-rent/settings/guest-portal?propertyId=p&step=suppliers#guest-order-order' },
      { kind: 'maintenance', startTime: '15:00', endTime: null },
    ]);
  });

  it('uses the property clock, excludes out-of-range rows and respects selected properties', () => {
    const rows = calendarActivities({
      ...range, properties: [{ id: 'p', timezone: 'America/New_York' }, { id: 'q' }], propertyIds: ['p'],
    }, [scheduled, { ...scheduled, propertyId: 'q' }], [guest], i18n.t, 'en');
    expect(rows).toMatchObject([{ kind: 'guest', startTime: '06:30' }]);
  });

  it('paginates across all properties and deduplicates repeated IDs', async () => {
    const get = vi.spyOn(ApiClient, 'get')
      .mockResolvedValueOnce({ total: 3, pageSize: 2, items: [scheduled, { ...scheduled, id: 'c2' }] })
      .mockResolvedValueOnce({ total: 3, pageSize: 2, items: [scheduled] });
    const signal = new AbortController().signal;
    expect(await loadCalendarRequests(range, signal)).toHaveLength(2);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenLastCalledWith('/service-requests', { ...range, page: 2, pageSize: 100 }, { signal });
  });
});

describe('work of the Cruscotto in the calendar', () => {
  const today: DashboardToday = {
    today: '2026-12-18',
    arrivals: { count: 0, items: [] },
    departures: { count: 0, items: [] },
    approvals: { count: 1, items: [{ bookingId: 'b3', propertyId: 'p', propertyName: 'Casa Test', numberOfGuests: 2, checkInDate: '2026-12-19', checkOutDate: '2026-12-22', respondBy: '2026-12-19T11:00:00Z' }] },
    todo: {
      count: 5,
      items: [
        { action: 'CompleteGuestCheckIn', priority: 2, dueAt: '2026-12-16T09:00:00Z', label: 'Greta Test', propertyId: 'p', propertyName: 'Casa Test', bookingId: 'b1', serviceRequestId: null, missing: [] },
        { action: 'SendAlloggiati', priority: 3, dueAt: '2026-12-20T09:00:00Z', label: 'Moreau Test', propertyId: 'p', propertyName: 'Casa Test', bookingId: 'b2', serviceRequestId: null, missing: [] },
        { action: 'RespondToRequest', priority: 1, dueAt: null, label: 'Ferri Test', propertyId: 'p', propertyName: 'Casa Test', bookingId: 'b3', serviceRequestId: null, missing: [] },
        { action: 'SendAlloggiati', priority: 3, dueAt: '2027-01-20T09:00:00Z', label: 'Later Test', propertyId: 'p', propertyName: 'Casa Test', bookingId: 'b4', serviceRequestId: null, missing: [] },
        { action: 'RespondToServiceRequest', priority: 4, dueAt: null, label: 'Idraulica', propertyId: 'p', propertyName: 'Casa Test', bookingId: null, serviceRequestId: 's1', missing: [] },
      ],
    },
    services: { count: 0, items: [] },
  };

  it('workActivities_PutsTheWorkOfABookingOnItsDayAndTheOverdueOnTheFirstDay', () => {
    const rows = workActivities({ from: '2026-12-18', to: '2026-12-24' }, today, i18n.getFixedT('it'));

    expect(rows.map(({ id, kind, date }) => ({ id, kind, date }))).toEqual([
      { id: 'work-CompleteGuestCheckIn-b1', kind: 'identity', date: '2026-12-18' },
      { id: 'work-SendAlloggiati-b2', kind: 'alloggiati', date: '2026-12-20' },
      { id: 'work-RespondToRequest-b3', kind: 'approval', date: '2026-12-19' },
    ]);
    expect(rows[0]).toMatchObject({ workAction: 'CompleteGuestCheckIn', bookingId: 'b1', href: '/app/short-rent/bookings/b1', title: "Completa i dati dell'ospite Greta Test" });
  });

  it('workActivities_KeepsOnlyTheShownProperties', () => {
    expect(workActivities({ from: '2026-12-18', to: '2026-12-24', propertyIds: ['q'] }, today, i18n.getFixedT('it'))).toEqual([]);
    expect(workActivities({ from: '2026-12-18', to: '2026-12-24', properties: [{ id: 'q' }] }, today, i18n.getFixedT('it'))).toEqual([]);
  });
});
