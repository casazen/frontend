import { describe, expect, it } from 'vitest';
import type { GuestSummary } from '@/types';
import { guestListChipCounts, guestListFilters, guestSpentText, stayStatus } from '../guest-list-insights';

const TODAY = '2026-12-18';
const stay = (checkIn: string, checkOut: string) => ({ bookingId: 'b1', propertyId: 'p1', propertyName: 'Casa Test', propertyCode: null, checkInDate: checkIn, checkOutDate: checkOut });
const guest = (extra: Partial<GuestSummary>): GuestSummary => ({
  id: 'g1', firstName: 'Ana', lastName: 'Ruiz', email: 'ana.ruiz@example.com', phoneNumber: '', city: '', country: 'ES', createdAt: '2026-10-01', ...extra,
});

describe('guest list insights', () => {
  it('maps the pill and the filters of the address to the request, with the next arrival as the default order', () => {
    expect(guestListFilters({ chip: 'all', filters: {} })).toEqual({ status: 'All', sort: 'NextArrival' });
    expect(guestListFilters({ chip: 'marketingConsent', filters: { country: 'ES', language: 'es', property: 'p1', order: 'Stays' } }))
      .toEqual({ status: 'MarketingConsent', country: 'ES', language: 'es', propertyId: 'p1', sort: 'Stays' });
    expect(guestListFilters({ chip: 'unknown', filters: { order: 'Nope' } })).toEqual({ status: 'All', sort: 'NextArrival' });
  });

  it('gives the counts of the pills only when the server sends them', () => {
    expect(guestListChipCounts(undefined)).toBeUndefined();
    expect(guestListChipCounts({ all: 9, inHouse: 1, arrivingSoon: 2, returning: 3, marketingConsent: 4 }))
      .toEqual({ all: 9, inHouse: 1, arrivingSoon: 2, returning: 3, marketingConsent: 4 });
  });

  it.each([
    [guest({ nextStay: stay('2026-12-18', '2026-12-20') }), { kind: 'arrivesToday' }],
    [guest({ nextStay: stay('2026-12-19', '2026-12-20') }), { kind: 'arrivesTomorrow' }],
    [guest({ nextStay: stay('2026-12-27', '2026-12-30') }), { kind: 'arrivesIn', days: 9 }],
    [guest({ isInHouse: true, nextStay: stay('2026-12-16', '2026-12-20') }), { kind: 'inHouse' }],
    [guest({ lastStay: stay('2026-12-15', '2026-12-18') }), { kind: 'leftToday' }],
    [guest({ lastStay: stay('2026-12-01', '2026-12-04') }), null],
    [guest({}), null],
  ])('tells the status of the shown stay', (row, expected) => {
    expect(stayStatus(row, TODAY)).toEqual(expected);
  });

  it('says the currencies are mixed when the server sends no total for a guest with stays', () => {
    expect(guestSpentText(guest({ staysCount: 2, totalSpent: null, totalSpentCurrency: null }), 'it', 'Valute diverse')).toBe('Valute diverse');
    expect(guestSpentText(guest({ staysCount: 0 }), 'it', 'Valute diverse')).toBe('—');
  });
});
