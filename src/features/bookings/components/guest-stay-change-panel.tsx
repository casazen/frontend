import { Calendar, Clock } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { formatStayDate, nightsBetween, parseStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking } from '@/types';

interface StayChange {
  id: string;
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  previousTotal: number;
  newTotal: number;
  currency: string;
}

export function GuestStayChangePanel({ booking, onApproved }: { booking: Pick<Booking, 'id' | 'checkInDate' | 'checkOutDate'>; onApproved: () => void }) {
  const bookingId = booking.id;
  const { t, i18n } = useTranslation();
  const endpoint = `/bookings/${bookingId}/guest-stay-change`;
  const query = useQuery({
    queryKey: ['guest-stay-change', bookingId],
    queryFn: () => ApiClient.get<{ pending: StayChange | null }>(endpoint),
    retry: false,
    refetchInterval: 30000,
  });
  const decision = useMutation({
    mutationFn: (action: 'approve' | 'decline') => ApiClient.post<void>(`${endpoint}/${query.data!.pending!.id}/${action}`),
    onSuccess: (_, action) => {
      void query.refetch();
      if (action === 'approve') onApproved();
    },
  });
  const change = query.data?.pending;
  if (!change) return decision.isSuccess && decision.variables === 'approve' ? <p role="status">{t('guestPortal.host.stayChangeApproved')}</p> : null;
  const day = (value: string, withMonth = true) =>
    formatStayDate(parseStayDate(value), i18n.language, { weekday: 'short', day: 'numeric', ...(withMonth && { month: 'short' }) });
  const [arrival, departure] = [parseStayDate(change.arrival), parseStayDate(change.departure)];
  const [arrivalWas, departureWas] = [parseStayDate(booking.checkInDate), parseStayDate(booking.checkOutDate)];
  const today = arrival !== arrivalWas
    ? t('bookingWorkspace.portal.nowDates', { arrival: day(arrivalWas, false), departure: day(departureWas, false) })
    : departure !== departureWas ? t('bookingWorkspace.portal.nowUntil', { departure: day(departureWas, false) }) : null;
  const rows = [
    {
      label: t('bookingWorkspace.portal.dates'),
      value: <>{day(arrival, arrival.slice(0, 7) !== departure.slice(0, 7))} → {day(departure)} · {t('booking.list.nights', { count: nightsBetween(arrival, departure) })}{today && <span className="text-xs font-normal text-muted-foreground"> ({today})</span>}</>,
    },
    { label: t('bookingWorkspace.portal.guests'), value: t('guestPortal.host.stayChangeGuests', { adults: change.adults, children: change.children }) },
    {
      label: t('bookingWorkspace.portal.total'),
      value: t('guestPortal.host.stayChangeTotals', { previous: formatCurrency(change.previousTotal, change.currency), proposed: formatCurrency(change.newTotal, change.currency) }),
    },
  ];
  return (
    <InfoCard divided title={t('bookingWorkspace.portal.stayChange')} data-testid="booking-stay-change"
      status={<StatusPill tone="warning" icon={Clock}>{t('bookingWorkspace.portal.toDecide')}</StatusPill>}>
      <NoticeBar tone="info" icon={Calendar}>{t('bookingWorkspace.portal.stayChangeAsked')}</NoticeBar>
      <dl className="grid gap-y-2.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-x-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-end gap-2 max-md:*:flex-1">
        <Button size="sm" className="pointer-coarse:min-h-11 max-md:border-danger-border max-md:text-danger-foreground" variant="outline" disabled={decision.isPending} onClick={() => decision.mutate('decline')}>{t('guestPortal.host.stayChangeDecline')}</Button>
        <Button size="sm" className="pointer-coarse:min-h-11 max-md:bg-[var(--ink-700)] max-md:hover:bg-[var(--ink-800)]" disabled={decision.isPending} onClick={() => decision.mutate('approve')}>{t('guestPortal.host.stayChangeApprove')}</Button>
      </div>
      {decision.isError && <NoticeBar tone="danger">{t('guestPortal.host.stayChangeError')}</NoticeBar>}
    </InfoCard>
  );
}
