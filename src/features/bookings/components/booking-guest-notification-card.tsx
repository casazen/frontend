import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { SkeletonCard } from '@/components/ui/skeleton';
import { AlloggiatiBookingPanel } from '@/features/alloggiati/components/alloggiati-booking-panel';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useProperty } from '@/queries/use-properties';
import type { Booking } from '@/types';
import { isSwissNotification, isSwissProperty, isTicinoProperty } from '../lib/swiss-stay-notice';
import { BookingSwissNotification } from './booking-swiss-notification';

type NotifiedStay = Pick<Booking, 'id' | 'propertyId' | 'checkInDate' | 'status'>;

export function BookingGuestNotificationCard({ booking, split = false, dataOpen }: { booking: NotifiedStay; split?: boolean; dataOpen?: boolean }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const property = useProperty(hasPermission('short-rent', 'property.read') ? booking.propertyId : '');
  const status = useAlloggiatiStatus(booking.id);
  const notification = status.data?.guestNotification;

  // Alloggiati Web is the Italian Questura: a stay in Switzerland owes its notification to the cantonal authority instead. The server judges the stay
  // first, as the check-in link does, so an Italian card never shows while the record of the property is unknown or does not say its country.
  const swissByServer = isSwissNotification(notification);
  const swissByProperty = property.data !== undefined && isSwissProperty(property.data);

  if (!swissByServer && !swissByProperty && (property.isLoading || status.isLoading)) {
    return <SkeletonCard lines={2} label={t('booking.swissNotification.loading')} />;
  }

  if (swissByServer || swissByProperty) {
    const ticino = swissByServer ? notification === 'Ticino' : property.data !== undefined && isTicinoProperty(property.data);
    return <BookingSwissNotification booking={booking} ticino={ticino} />;
  }

  if (split) return <AlloggiatiBookingPanel bookingId={booking.id} checkInDate={booking.checkInDate} split dataOpen={dataOpen} />;

  return (
    <InfoCard divided icon={ShieldCheck} tone="success" title={t('booking.detailPage.alloggiatiWeb')}>
      <AlloggiatiBookingPanel bookingId={booking.id} checkInDate={booking.checkInDate} />
    </InfoCard>
  );
}
