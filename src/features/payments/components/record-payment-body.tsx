import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar } from 'lucide-react';
import { SkeletonCard } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { useBookings } from '@/queries/use-bookings';
import { formatStayDate, isStayDate } from '@/lib/stay-dates';
import { RecordPaymentForm, type RecordPaymentOption } from './record-payment-form';
import { balanceOf, canRecordPayment } from '../lib/record-payment';

interface RecordPaymentBodyProps {
  wantedBookingId?: string | null;
  canCreateBooking?: boolean;
  onRecorded: () => void;
  onCancel: () => void;
}

/** The bookings a payment can be recorded on (not cancelled, not from a portal, which collects itself) and the form, with loading, error and empty states. */
export function RecordPaymentBody({ wantedBookingId, canCreateBooking = true, onRecorded, onCancel }: RecordPaymentBodyProps) {
  const { t, i18n } = useTranslation();
  const bookingsQuery = useBookings({ page: 1, pageSize: 100 });

  const options = useMemo<RecordPaymentOption[]>(
    () =>
      (bookingsQuery.data?.items ?? []).filter(canRecordPayment).map((booking) => ({
        id: booking.id,
        label: [
          `${booking.guest.firstName} ${booking.guest.lastName} - ${booking.bookingCode || booking.id.slice(0, 8)}`,
          booking.propertyName,
          booking.checkInDate && isStayDate(booking.checkInDate) ? formatStayDate(booking.checkInDate, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }) : null,
        ].filter(Boolean).join(' · '),
        balance: balanceOf(booking),
        currency: booking.currency,
      })),
    [bookingsQuery.data, i18n.language],
  );
  const initialBookingId = options.some((option) => option.id === wantedBookingId) ? (wantedBookingId ?? undefined) : undefined;

  if (bookingsQuery.isError) {
    return <ErrorState title={t('booking.list.loadError')} error={bookingsQuery.error} onRetry={() => void bookingsQuery.refetch()} showSupport />;
  }
  if (bookingsQuery.isLoading) return <SkeletonCard lines={4} label={t('booking.list.loading')} />;
  if (options.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title={t('payment.create.noBookingsTitle')}
        description={t('payment.create.noBookingsDescription')}
        action={canCreateBooking ? { label: t('booking.list.newBooking'), href: '/app/short-rent/bookings/create' } : undefined}
      />
    );
  }
  return <RecordPaymentForm options={options} initialBookingId={initialBookingId} onRecorded={onRecorded} onCancel={onCancel} />;
}
