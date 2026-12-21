import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import type { Booking } from '@/types';
import { BOOKINGS_PATH } from '../lib/booking-list-query';

export function BookingDrawerNextStep({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const awaitsHost = booking.status === 'Pending' && booking.onSiteRequestState === 'AwaitingHostApproval';
  if (!awaitsHost || !hasPermission('short-rent', 'booking.write')) return null;
  return (
    <div className="space-y-2 rounded-lg bg-primary-soft p-4 ring-1 ring-inset ring-primary/20" data-testid="booking-drawer-next">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary-text">{t('detailDrawer.booking.now')}</p>
      <p className="text-sm">{t('detailDrawer.booking.respond')}</p>
      <Button asChild className="h-auto min-h-11 whitespace-normal py-2">
        <Link to={`${BOOKINGS_PATH}/${booking.id}`}>{t('detailDrawer.booking.respondCta')}</Link>
      </Button>
    </div>
  );
}
