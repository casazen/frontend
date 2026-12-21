import { useTranslation } from 'react-i18next';
import { useBookingCheckInSession } from '@/queries/use-checkin';

export function ReminderStatus({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const { data } = useBookingCheckInSession(bookingId);
  if (!data?.reminderSentAt || data.emailStatus !== 'Sent' || !data.sentAt) return null;
  return <p className="text-sm text-muted-foreground">{t('checkInFollowUp.sent')}</p>;
}
