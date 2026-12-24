import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { guestsApi } from '@/api/guests.api';
import { verificationApi } from '@/api/verification.api';
import { Input } from '@/components/ui/input';
import { channelLabelKey } from '@/features/verification/workbench/workbench-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { useBooking } from '@/queries/use-bookings';
import type { Guest } from '@/types';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AccessCodePanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const { hasPermission } = useWorkspace();
  const booking = useBooking(item.bookingId ?? '');
  const guestId = booking.data?.guestId;
  const asksEmail = Boolean(booking.data) && !booking.data?.guest.email && Boolean(guestId) && hasPermission('short-rent', 'guest.write');
  const guest = useQuery({ queryKey: ['today-panels', 'guest', guestId], queryFn: () => guestsApi.getById(guestId ?? ''), enabled: asksEmail, gcTime: 0 });
  const failed = booking.isError ? booking : guest.isError ? guest : null;
  if (failed || !booking.data || (asksEmail && !guest.data)) {
    return <PanelFrame loading={!failed} failed={failed && { error: getProblemMessage(failed.error, t), onRetry: () => void failed.refetch() }} />;
  }
  return <SendCode bookingId={booking.data.id} name={item.stay?.guestName ?? booking.data.guest.firstName} email={booking.data.guest.email} guest={asksEmail ? guest.data : undefined} />;
}

function withEmail(guest: Guest, email: string) {
  const { firstName, lastName, phoneNumber, address, city, postalCode, country, notes } = guest;
  return { firstName, lastName, phoneNumber, address, city, postalCode, country, notes, email };
}

function SendCode({ bookingId, name, email, guest }: { bookingId: string; name: string; email?: string; guest?: Guest }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const [typed, setTyped] = useState('');
  const [byHand, setByHand] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const send = () => void action.run(async () => {
    if (guest) await guestsApi.update(guest.id, withEmail(guest, typed.trim()));
    const delivery = await verificationApi.sendAccessCode(bookingId);
    if (delivery.status !== 'sent') {
      setByHand(true);
      throw new KnownPanelError(t('verification.workbench.code.noChannelHint'));
    }
    return { title: t('panels.guests.code.sent', { name }), body: t('panels.guests.codeSentBy', { channels: delivery.channels.map((channel) => t(channelLabelKey(channel))).join(', ') }) };
  }, { message: knownPanelMessage });
  const show = () => void action.run(async () => setCode((await verificationApi.revealAccessCode(bookingId)).code), { key: 'show' });

  return (
    <PanelFrame action={action} submitLabel={guest ? t('panels.guests.code.saveAndSend') : t('panels.guests.code.send')} onSubmit={send}
      others={byHand ? [{ label: t('panels.guests.code.show'), onClick: show, key: 'show' }] : []}>
      {guest ? (
        <>
          <PanelNote tone="warn">{t('panels.guests.code.noEmail')}</PanelNote>
          <PanelField label={t('panels.guests.code.emailOf', { name })} needed={!EMAIL.test(typed.trim())}>
            <Input type="email" autoComplete="off" className="h-11" value={typed} maxLength={255} onChange={(event) => setTyped(event.target.value)} />
          </PanelField>
        </>
      ) : <><p className="text-sm">{t('panels.guests.code.how')}</p><PanelFacts facts={[{ label: t('panels.guests.email'), value: email }]} /></>}
      {code ? <p className="font-mono text-2xl font-semibold" data-testid="panel-access-code">{code}</p> : null}
    </PanelFrame>
  );
}
