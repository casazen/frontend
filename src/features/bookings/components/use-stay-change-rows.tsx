import { useTranslation } from 'react-i18next';
import { formatStayDate, nightsBetween, parseStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking } from '@/types';
import type { StayChange } from '@/types/stay-change.types';
import type { StayChangeFact } from './stay-change-facts';

type ProposedStay = Pick<StayChange, 'arrival' | 'departure' | 'adults' | 'children' | 'previousTotal' | 'newTotal' | 'currency'>;

export function useStayDates() {
  const { t, i18n } = useTranslation();
  const day = (value: string, withMonth = true) =>
    formatStayDate(parseStayDate(value), i18n.language, { weekday: 'short', day: 'numeric', ...(withMonth && { month: 'short' }) });
  const range = (from: string, to: string) => {
    const [arrival, departure] = [parseStayDate(from), parseStayDate(to)];
    return `${day(arrival, arrival.slice(0, 7) !== departure.slice(0, 7))} → ${day(departure)} · ${t('booking.list.nights', { count: nightsBetween(arrival, departure) })}`;
  };
  return { day, range };
}

export function useStayChangeRows(booking: Pick<Booking, 'checkInDate' | 'checkOutDate'>) {
  const { t } = useTranslation();
  const { day, range } = useStayDates();
  return (change: ProposedStay): StayChangeFact[] => {
    const [arrivalWas, departureWas] = [parseStayDate(booking.checkInDate), parseStayDate(booking.checkOutDate)];
    const today = parseStayDate(change.arrival) !== arrivalWas
      ? t('bookingWorkspace.portal.nowDates', { arrival: day(arrivalWas, false), departure: day(departureWas, false) })
      : parseStayDate(change.departure) !== departureWas ? t('bookingWorkspace.portal.nowUntil', { departure: day(departureWas, false) }) : null;
    return [
      {
        label: t('bookingWorkspace.portal.dates'),
        value: <>{range(change.arrival, change.departure)}{today && <span className="text-xs font-normal text-muted-foreground"> ({today})</span>}</>,
      },
      {
        label: t('bookingWorkspace.portal.guests'),
        value: `${t('bookingWorkspace.portal.adults', { count: change.adults })}, ${t('bookingWorkspace.portal.children', { count: change.children })}`,
      },
      { label: t('bookingWorkspace.portal.total'), value: `${formatCurrency(change.previousTotal, change.currency)} → ${formatCurrency(change.newTotal, change.currency)}` },
    ];
  };
}
