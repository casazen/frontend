import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bookingsApi } from '@/api/bookings.api';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { copyTextToClipboard } from '@/lib/utils';
import { useBooking } from '@/queries/use-bookings';
import { checkInEmailErrorLabel } from '@/queries/use-checkin';
import { useCheckInLinkDelivery } from '@/queries/use-checkin-link-delivery';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';

export default function CheckInLinkPanel() {
  const { t, i18n } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const bookingId = item.bookingId ?? '';
  const booking = useBooking(bookingId);
  const delivery = useCheckInLinkDelivery(bookingId, true);
  const [byHand, setByHand] = useState<string | null>(null);
  const [openedAt] = useState(() => Date.now());

  if (!booking.data || delivery.isPending) {
    return <PanelFrame loading={!booking.isError} failed={booking.isError && { error: getProblemMessage(booking.error, t), onRetry: () => void booking.refetch() }} />;
  }
  const { email, firstName } = booking.data.guest;
  const name = item.stay?.guestName ?? firstName;
  const current = delivery.data;
  const expired = Boolean(current?.expiresAt && Date.parse(current.expiresAt) <= openedAt);

  const send = () => void action.run(async () => {
    const issued = await bookingsApi.resendCheckInLink(bookingId);
    if (issued.emailStatus === 'Failed') {
      setByHand(issued.checkInLink);
      throw new KnownPanelError(checkInEmailErrorLabel(issued.emailError, t));
    }
    return { title: t('panels.guests.link.sent', { name }), body: t('panels.guests.link.sentBody', { email }) };
  }, { message: knownPanelMessage });

  const copy = () => void action.run(async () => {
    const usable = !expired && current?.checkInLink ? current.checkInLink : (await bookingsApi.createCheckInLink(bookingId)).checkInLink;
    try {
      await copyTextToClipboard(usable);
    } catch {
      setByHand(usable);
      throw new KnownPanelError(t('checkin.link.copyFailed'));
    }
    return { title: t('panels.guests.link.copied'), body: t('panels.guests.link.copiedBody', { name }) };
  }, { key: 'copy', message: knownPanelMessage });

  const until = expired ? t('panels.guests.link.expired')
    : current?.expiresAt ? t('checkin.link.expiresAt', { date: formatRomeDateTime(current.expiresAt, i18n.language) })
      : t('panels.guests.link.new');
  return (
    <PanelFrame action={action} submitLabel={email ? t('panels.guests.link.send') : t('panels.guests.link.copy')} onSubmit={email ? send : copy}
      others={email ? [{ label: t('panels.guests.link.copy'), onClick: copy, key: 'copy' }] : []}>
      {!email ? <PanelNote tone="warn">{t('panels.guests.link.noEmail')}</PanelNote>
        : current?.state === 'Failed' ? <PanelNote tone="warn">{t('panels.guests.link.failed', { email })}</PanelNote> : null}
      <PanelFacts facts={[{ label: t('panels.guests.link.link'), value: until }, { label: t('panels.guests.email'), value: email }]} />
      {byHand ? <Input readOnly value={byHand} aria-label={t('checkin.link.copyTitle')} className="h-11 font-mono text-xs" onFocus={(event) => event.currentTarget.select()} data-testid="link-by-hand" /> : null}
    </PanelFrame>
  );
}
