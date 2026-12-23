import { describe, expect, it } from 'vitest';
import type { Booking } from '@/types';
import type { BookingMoney, BookingMoneyLine } from '@/types/booking-workspace.types';
import type { StayTouristTax } from '@/types/checkin-wizard.types';
import { parseAmount } from '../payments/amount-input';
import { guestDuesOf } from '../payments/guest-dues';

const booking = (over: Partial<Booking> = {}) => ({ id: 'b-1', status: 'Confirmed', source: 'Manual', totalPrice: 500, paidAmount: 0, paymentState: 'Unpaid', ...over }) as Booking;
const tax = { kind: 'TouristTax', label: 'Imposta', amount: 12, payer: 'Guest', settled: false } as BookingMoneyLine;
const extra = {
  kind: 'Extra', label: 'Culla', amount: 20, payer: 'Guest', settled: false,
  charge: { id: 'c-1', name: 'Culla', amount: 20, inPrice: false, settled: false, addedByHost: true },
} as BookingMoneyLine;
const money = (toCollectFromGuest: number, lines: BookingMoneyLine[]) => ({ currency: 'EUR', toCollectFromGuest, lines }) as BookingMoney;
const toCollect = { collection: { status: 'ToCollect', toCollect: 12, onlinePaymentAvailable: true, onlinePayable: 12 } } as StayTouristTax;

describe('parseAmount', () => {
  it.each([
    ['25', 25], ['25,5', 25.5], ['25.50', 25.5], ['1.250,00', 1250], ['1.250', 1250], ['1 250,00 €', 1250],
    ['0', null], ['-5', null], ['12,345', null], ['abc', null], ['', null],
  ])('reads «%s» as %s', (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });
});

describe('guestDuesOf', () => {
  it('lists the balance, the tax and each extra without counting any of them twice', () => {
    expect(guestDuesOf(booking(), money(532, [tax, extra]), toCollect)).toEqual([
      { kind: 'stay', id: 'stay', amount: 500 },
      { kind: 'tax', id: 'tax', amount: 12, online: true },
      { kind: 'charge', id: 'c-1', name: 'Culla', amount: 20, addedByHost: true },
    ]);
  });

  it('leaves the tax out while the host is not the one who collects it', () => {
    expect(guestDuesOf(booking(), money(12, [tax]), undefined)).toEqual([]);
  });

  it('asks nothing of a cancelled booking or of one already paid', () => {
    expect(guestDuesOf(booking({ status: 'Cancelled' }), money(20, [extra]), undefined)).toEqual([]);
    expect(guestDuesOf(booking(), money(0, [{ ...extra, settled: true }]), undefined)).toEqual([]);
  });
});
