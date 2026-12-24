import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bookingMessagesApi } from '@/api/booking-messages.api';
import { bookingsApi } from '@/api/bookings.api';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { useBooking } from '@/queries/use-bookings';
import { newIdempotencyKey } from '@/queries/use-thread-send';
import { GUEST_MESSAGE_MAX_LENGTH } from '@/types/guest-message.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

export default function SpecialRequestPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const bookingId = item.bookingId ?? '';
  const booking = useBooking(bookingId);
  const [answer, setAnswer] = useState('');
  const attempt = useRef<{ text: string; key: string; sent: boolean } | null>(null);
  if (!booking.data) return <PanelFrame loading={booking.isPending} failed={booking.isError && { error: getProblemMessage(booking.error, t), onRetry: () => void booking.refetch() }} />;

  const name = item.stay?.guestName ?? `${booking.data.guest.firstName} ${booking.data.guest.lastName}`;
  const text = answer.trim();

  const reply = () => void action.run(async () => {
    if (attempt.current?.text !== text) attempt.current = { text, key: newIdempotencyKey(), sent: false };
    const sending = attempt.current;
    if (!sending.sent) {
      await bookingMessagesApi.send(bookingId, text, sending.key);
      sending.sent = true;
    }
    await bookingsApi.markSpecialRequestsHandled(bookingId);
    return { title: t('panels.guests.special.replied', { name }) };
  });
  const handled = () => void action.run(async () => {
    await bookingsApi.markSpecialRequestsHandled(bookingId);
    return { title: t('panels.guests.special.handled', { name }) };
  }, { key: 'handled' });

  return (
    <PanelFrame action={action} submitLabel={t('panels.guests.special.reply')} onSubmit={reply} others={[{ label: t('panels.guests.special.markDone'), onClick: handled, key: 'handled' }]}>
      <PanelNote><p className="text-muted-foreground">{name}</p><p>{t('panels.frame.quote', { text: booking.data.specialRequests })}</p></PanelNote>
      <PanelField label={t('panels.guests.special.answer')} needed={!text}>
        <Textarea rows={4} value={answer} maxLength={GUEST_MESSAGE_MAX_LENGTH} onChange={(event) => setAnswer(event.target.value)} />
      </PanelField>
    </PanelFrame>
  );
}
