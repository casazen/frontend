import type { TFunction } from 'i18next';
import type { Booking } from '@/types';
import type { BookingMoney, BookingMoneyLine } from '@/types/booking-workspace.types';

export function chargeName(t: TFunction, line: BookingMoneyLine): string {
  if (line.charge) return line.charge.name;
  return line.kind === 'Extra' ? line.label : t(`bookingWorkspace.payments.line.${line.kind}`);
}

export function lineDetail(t: TFunction, line: BookingMoneyLine, amount: (value: number) => string, booking?: Party): string | null {
  if (line.kind === 'Stay') {
    if (!line.nights) return null;
    const nights = t('booking.list.nights', { count: line.nights });
    return line.pricePerNight ? `${nights} × ${amount(line.pricePerNight)}` : nights;
  }
  if (line.kind === 'Cleaning') return t('bookingWorkspace.payments.flatRate');
  if (line.kind === 'TouristTax') return line.tax ? taxDetail(t, line.tax, amount, booking) : null;
  if (!line.charge) return null;
  const { agreedTime, agreedCalendar } = line.charge;
  return agreedTime
    ? t(agreedCalendar === 'EarlyCheckIn' ? 'bookingWorkspace.payments.extraFrom' : 'bookingWorkspace.payments.extraUntil', { time: agreedTime })
    : t('bookingWorkspace.payments.extra');
}

type Party = Pick<Booking, 'numberOfAdults' | 'numberOfChildren'>;

function taxDetail(t: TFunction, tax: NonNullable<BookingMoneyLine['tax']>, amount: (value: number) => string, booking?: Party): string | null {
  const parts: string[] = [];
  // Only when the counts match is it known that who pays are the adults and who is exempt are the minors.
  const minorsExempt = tax.exemptGuests > 0 && booking?.numberOfAdults === tax.taxedGuests && booking?.numberOfChildren === tax.exemptGuests;
  if (tax.taxedGuests > 0) {
    const guests = t(minorsExempt ? 'bookingWorkspace.guests.adults' : 'bookingWorkspace.payments.taxedGuests', { count: tax.taxedGuests });
    const nights = tax.nights > 0 ? [t('booking.list.nights', { count: tax.nights })] : [];
    parts.push([guests, ...nights, ...(tax.ratePerNight ? [amount(tax.ratePerNight)] : [])].join(' × '));
  }
  if (tax.exemptGuests > 0) parts.push(t(`bookingWorkspace.payments.${minorsExempt ? 'exemptMinors' : 'exemptGuests'}`, { count: tax.exemptGuests }));
  if (tax.ratePerNight) parts.push(t('bookingWorkspace.payments.municipalRate'));
  return parts.join(' · ') || null;
}

/** The tourist tax inside the total: the host collects it for the municipality, it is not income of the stay. */
export function touristTaxOf(money: Pick<BookingMoney, 'lines'>): number {
  return money.lines.reduce((sum, line) => (line.kind === 'TouristTax' ? sum + line.amount : sum), 0);
}
