import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { SkeletonCard } from '@/components/ui/skeleton';
import { AlloggiatiBookingPanel } from '@/features/alloggiati/components/alloggiati-booking-panel';
import { useWorkspace } from '@/hooks/use-workspace';
import { useProperty } from '@/queries/use-properties';
import type { Booking } from '@/types';
import { isSwissProperty, isTicinoProperty } from '../lib/swiss-stay-notice';
import { BookingSwissNotification } from './booking-swiss-notification';

type NotifiedStay = Pick<Booking, 'id' | 'propertyId' | 'checkInDate' | 'status'>;

export function BookingGuestNotificationCard({ booking }: { booking: NotifiedStay }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const property = useProperty(hasPermission('short-rent', 'property.read') ? booking.propertyId : '');

  if (property.isLoading) return <SkeletonCard lines={2} label={t('booking.swissNotification.loading')} />;

  // Alloggiati Web is the Italian Questura: a stay in Switzerland owes its notification to the cantonal authority instead.
  if (property.data && isSwissProperty(property.data)) {
    return <BookingSwissNotification booking={booking} ticino={isTicinoProperty(property.data)} />;
  }

  return (
    <InfoCard icon={ShieldCheck} tone="success" title={t('booking.detailPage.alloggiatiWeb')}>
      <AlloggiatiBookingPanel bookingId={booking.id} checkInDate={booking.checkInDate} />
    </InfoCard>
  );
}
