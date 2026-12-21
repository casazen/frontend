import { useTranslation } from 'react-i18next';
import { CircleCheck, Clock } from 'lucide-react';
import type { OwnerBookingNetStatus } from '@/types';
import { StatusPill } from './portal-parts';

export function NetStatus({ status }: { status: OwnerBookingNetStatus }) {
  const { t } = useTranslation();
  const Icon = status === 'Final' ? CircleCheck : Clock;
  return (
    <StatusPill tone={status === 'Final' ? 'success' : 'warning'} className="gap-1" data-testid="owner-booking-status" data-status={status}>
      <Icon aria-hidden="true" className="size-3.5" />
      {t(`ownerPortal.bookings.status.${status}`)}
    </StatusPill>
  );
}
