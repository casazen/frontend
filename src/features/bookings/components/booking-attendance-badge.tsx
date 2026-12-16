import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@/components/shared/status/status-badge';
import type { Booking } from '@/types';
import { isNoShow } from '../lib/stay-actions';

export function BookingAttendanceBadge({ booking, testId }: { booking: Booking; testId?: string }) {
  const { t } = useTranslation();
  const noShow = isNoShow(booking)
    ? { label: t('checkin.wizard.notExpected.NoShow.title'), tone: 'warning', icon: 'alert-circle' } as const
    : undefined;
  return <StatusBadge kind="booking" status={booking.status} data-testid={testId} {...noShow} />;
}
