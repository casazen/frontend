import type { OwnerMonthlyStatement, OwnerPayoutSchedule, OwnerPropertyBalance } from '@/types/owner-monthly-statement.types';

export const OWNER_ID = '11111111-1111-4111-8111-111111111111';
export const VUL_ID = '22222222-2222-4222-8222-222222222222';
export const CAR_ID = '33333333-3333-4333-8333-333333333333';

export function statementFixture(overrides: Partial<OwnerMonthlyStatement> = {}): OwnerMonthlyStatement {
  return {
    ownerId: OWNER_ID,
    ownerName: 'Paola Neri',
    year: 2026,
    month: 11,
    status: 'Estimate',
    nights: { booked: 15, ownStays: 2, available: 60, occupancy: 0.25 },
    properties: [
      {
        propertyId: VUL_ID,
        name: 'Villa Ulivo',
        shortCode: 'VUL',
        nights: { booked: 10, ownStays: 2, available: 30, occupancy: 0.3333 },
        bookings: [
          { bookingRef: 'TEST-BK-0412', arrival: '2026-11-06', departure: '2026-11-09', nights: 3, channel: 'BookingCom', currency: 'EUR', stay: 780, channelCommission: -117, agencyCommission: -132.6, costs: -40, net: 490.4 },
          { bookingRef: 'TEST-BK-0427', arrival: '2026-11-14', departure: '2026-11-18', nights: 4, channel: 'Airbnb', currency: 'EUR', stay: 920, channelCommission: -138, agencyCommission: -156.4, costs: -40, net: 585.6 },
        ],
        expenses: [
          { date: '2026-11-16', kind: 'Intervention', label: 'Intervento', currency: 'EUR', amount: -60, reference: null, description: 'Idraulica' },
          { date: '2026-11-28', kind: 'Correction', label: 'Rettifica', currency: 'EUR', amount: 30, reference: null, description: null },
        ],
        totals: [{ currency: 'EUR', stay: 1700, channelCommission: -255, agencyCommission: -289, costs: -80, expenses: -30, ownerNet: 1046 }],
      },
      {
        propertyId: CAR_ID,
        name: 'Chalet Arolla',
        shortCode: 'CAR',
        nights: { booked: 5, ownStays: 0, available: 30, occupancy: 0.1667 },
        bookings: [
          { bookingRef: 'TEST-BK-0440', arrival: '2026-11-12', departure: '2026-11-15', nights: 3, channel: 'Airbnb', currency: 'CHF', stay: 690, channelCommission: -103.5, agencyCommission: -117.3, costs: -60, net: 409.2 },
        ],
        expenses: [],
        totals: [{ currency: 'CHF', stay: 690, channelCommission: -103.5, agencyCommission: -117.3, costs: -60, expenses: 0, ownerNet: 409.2 }],
      },
    ],
    ownStays: [
      { stayId: 'stay-1', propertyId: VUL_ID, propertyName: 'Villa Ulivo', propertyShortCode: 'VUL', arrival: '2026-11-24', departure: '2026-11-26', nights: 2, nightsInPeriod: 2 },
    ],
    ownerLines: [{ date: '2026-11-30', kind: 'Charge', label: 'Riaddebito', currency: 'EUR', amount: -12, reference: null, description: 'Spedizione chiavi' }],
    totals: [
      { currency: 'CHF', stay: 690, channelCommission: -103.5, agencyCommission: -117.3, costs: -60, expenses: 0, adjustments: 0, ownerNet: 409.2, withholding: 0 },
      { currency: 'EUR', stay: 1700, channelCommission: -255, agencyCommission: -289, costs: -80, expenses: -30, adjustments: -12, ownerNet: 1034, withholding: 357 },
    ],
    transfers: [
      { payoutId: 'payout-1', paidOn: '2026-12-04', executionDate: '2026-12-05', state: 'Scheduled', currency: 'EUR', gross: 1034, withholding: 357, net: 677, reference: null },
    ],
    saldo: [{ currency: 'EUR', amount: 677 }],
    ...overrides,
  };
}

export function scheduleFixture(overrides: Partial<OwnerPayoutSchedule> = {}): OwnerPayoutSchedule {
  return {
    from: '2027-01-01',
    to: '2027-01-31',
    today: '2026-12-21',
    rows: [
      { payoutId: 'p-vul', ownerId: OWNER_ID, ownerName: 'Paola Neri', date: '2027-01-05', paidOn: '2027-01-05', executionDate: null, state: 'Recorded', upcoming: true, statementYear: 2026, statementMonth: 12, currency: 'EUR', gross: 1390, withholding: 291.5, net: 1098.5, reference: null, slipNumber: 7 },
      { payoutId: 'p-lag', ownerId: 'owner-lario', ownerName: 'Immobiliare Lario Test', date: '2027-01-09', paidOn: '2027-01-09', executionDate: '2027-01-09', state: 'Scheduled', upcoming: true, statementYear: 2026, statementMonth: 12, currency: 'EUR', gross: 3327.8, withholding: 0, net: 3327.8, reference: null, slipNumber: null },
      { payoutId: 'p-car', ownerId: 'owner-verdi', ownerName: 'Elena Verdi Test', date: '2027-01-08', paidOn: '2027-01-08', executionDate: null, state: 'Recorded', upcoming: true, statementYear: 2026, statementMonth: 12, currency: 'CHF', gross: 3410, withholding: 0, net: 3410, reference: null, slipNumber: null },
      { payoutId: 'p-old', ownerId: OWNER_ID, ownerName: 'Paola Neri', date: '2027-01-02', paidOn: '2027-01-02', executionDate: null, state: 'Paid', upcoming: false, statementYear: 2026, statementMonth: 11, currency: 'EUR', gross: 1098.5, withholding: 0, net: 1098.5, reference: null, slipNumber: 6 },
    ],
    totals: [
      { currency: 'CHF', upcoming: 3410, past: 0, upcomingCount: 1, pastCount: 0 },
      { currency: 'EUR', upcoming: 4426.3, past: 1098.5, upcomingCount: 2, pastCount: 1 },
    ],
    ...overrides,
  };
}

export const BALANCES: OwnerPropertyBalance[] = [
  { ownerId: OWNER_ID, ownerName: 'Paola Neri', propertyId: VUL_ID, propertyName: 'Villa Ulivo', currency: 'EUR', balance: 1098.5 },
  { ownerId: OWNER_ID, ownerName: 'Paola Neri', propertyId: null, propertyName: null, currency: 'EUR', balance: -500 },
  { ownerId: 'owner-rossi', ownerName: 'Studio Rossi Test', propertyId: 'prop-mar', propertyName: 'Monolocale Marina', currency: 'EUR', balance: -148 },
  { ownerId: 'owner-verdi', ownerName: 'Elena Verdi Test', propertyId: CAR_ID, propertyName: 'Chalet Arolla', currency: 'CHF', balance: 3410 },
];
