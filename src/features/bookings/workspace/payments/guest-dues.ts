import type { TFunction } from 'i18next';
import { canRecordPayment } from '@/features/payments/lib/record-payment';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import type { StayTouristTax } from '@/types/checkin-wizard.types';

export type GuestDue =
  | { kind: 'stay'; id: 'stay'; amount: number }
  | { kind: 'tax'; id: 'tax'; amount: number; online: boolean }
  | { kind: 'charge'; id: string; name: string; amount: number; addedByHost: boolean };

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * What the guest still owes the host, one entry for each thing paid on its own: the balance of the stay (never on a booking a portal collects), the tourist tax
 * the host collects and each extra. The balance leaves out what the other two already count.
 */
export function guestDuesOf(booking: Booking, money: BookingMoney, tax: StayTouristTax | undefined): GuestDue[] {
  if (booking.status === 'Cancelled' || money.toCollectFromGuest <= 0) return [];
  const apart = money.lines.filter((line) => line.payer === 'Guest' && line.settled === false);
  const balance = cents(money.toCollectFromGuest - apart.reduce((sum, line) => sum + line.amount, 0));
  const collection = tax?.collection;
  const dues: GuestDue[] = [];
  if (balance > 0 && canRecordPayment(booking)) dues.push({ kind: 'stay', id: 'stay', amount: balance });
  for (const line of apart) {
    if (line.charge) dues.push({ kind: 'charge', id: line.charge.id, name: line.charge.name, amount: line.amount, addedByHost: line.charge.addedByHost });
    else if (line.kind === 'TouristTax' && collection?.status === 'ToCollect' && collection.toCollect > 0)
      dues.push({ kind: 'tax', id: 'tax', amount: collection.toCollect, online: collection.onlinePaymentAvailable && collection.onlinePayable > 0 });
  }
  return dues;
}

export function dueName(t: TFunction, due: GuestDue): string {
  return due.kind === 'charge' ? due.name : t(`bookingWorkspace.record.${due.kind}`);
}
