import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import { BookingEditSettlement } from '@/features/bookings/components/booking-edit-settlement';
import { channelVersionChange, stayLockOf } from '@/features/bookings/lib/booking-change';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { syncReasonKey } from '@/features/bookings/lib/octorate-sync';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { formatStayDate } from '@/lib/stay-dates';
import { useBooking, useRetryOctorateSync } from '@/queries/use-bookings';
import type { Booking } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelNote } from '../panel-parts';
import { useStayChange } from './use-stay-change';

export default function TwoVersionsPanel({ item }: { item: WorkItem }) {
  const query = useBooking(item.bookingId ?? '', { fresh: true });
  return query.data && query.isFetchedAfterMount
    ? <TwoVersions booking={query.data} />
    : <PanelFrame loading={!query.isError} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

function TwoVersions({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const retry = useRetryOctorateSync();
  const stayChange = useStayChange(booking);
  const [choice, setChoice] = useState<'casazen' | 'channel' | null>(null);
  const sync = booking.octorateSync;
  const theirs = sync?.octorateVersion;
  const change = stayLockOf(booking) === null ? channelVersionChange(booking, theirs) : null;
  const inConflict = sync?.state === 'Conflict' && sync.lastOperation === 'Update';
  const quote = choice === 'channel' ? stayChange.quoteOf(change) : null;

  const day = (value: string | null | undefined) =>
    value ? formatStayDate(stayDateOf(value), i18n.language, { day: 'numeric', month: 'short' }) : t('booking.edit.conflict.notAvailable');
  const version = (from: string | null | undefined, to: string | null | undefined, guests: number | null | undefined) =>
    [`${day(from)} – ${day(to)}`, typeof guests === 'number' ? t('booking.list.guestCount', { count: guests }) : null].filter(Boolean).join(', ');

  const keepOurs = (overwrite: boolean) => void action.run(async () => {
    await retry.mutateAsync({ id: booking.id, overwrite });
    return { title: t('panels.sync.sending'), body: t('panels.sync.sendingBody') };
  }, { fallback: t('booking.edit.sync.retryFailed') });

  const takeTheirs = () => void action.run(async () => {
    if (!change || !(await stayChange.apply(change))) return;
    return { title: t('panels.sync.taken'), body: quote && quote.action !== 'none' ? t('panels.stayChange.money') : undefined };
  }, { fallback: t('toast.bookingUpdateFailed') });

  if (!sync || !inConflict) {
    const failed = sync?.state === 'Failed' || sync?.state === 'Conflict';
    return (
      <PanelFrame action={action} submitLabel={t('booking.edit.sync.retry')} onSubmit={failed && sync?.canRetry ? () => keepOurs(false) : undefined}>
        <PanelNote tone={failed ? 'warn' : 'info'}>
          {failed ? t(syncReasonKey(sync?.errorCode)) : t(sync?.state === 'Pending' ? 'booking.edit.sync.pending' : 'panels.sync.nothing')}
        </PanelNote>
      </PanelFrame>
    );
  }

  return (
    <PanelFrame
      action={action}
      title={t('panels.sync.title')}
      submitLabel={t(choice === 'channel' && stayChange.asksFirst(change) ? 'panels.stayChange.see' : 'panels.sync.submit')}
      onSubmit={sync.canRetry || change ? () => (choice === 'channel' ? takeTheirs() : keepOurs(true)) : undefined}
      submitDisabled={choice === 'channel' && stayChange.refused(change)}
    >
      <PanelChoices legend={t('panels.sync.legend')} legendVisible needed={choice === null}>
        <ChoiceCard name="stay-version" value="casazen" checked={choice === 'casazen'} disabled={!sync.canRetry} onChange={() => setChoice('casazen')}
          title={t('panels.sync.ours', { stay: version(booking.checkInDate, booking.checkOutDate, booking.numberOfGuests) })} description={t('panels.sync.oursHint')} />
        <ChoiceCard name="stay-version" value="channel" checked={choice === 'channel'} disabled={!change} onChange={() => setChoice('channel')}
          title={t('panels.sync.theirs', { stay: version(theirs?.checkIn, theirs?.checkOut, theirs?.guests) })} description={t(change ? 'panels.sync.theirsHint' : 'panels.sync.theirsLocked')} />
      </PanelChoices>
      {quote ? <PanelNote tone={quote.action === 'none' ? 'info' : 'warn'}><BookingEditSettlement quote={quote} /></PanelNote> : null}
      {choice === 'channel' && stayChange.refused(change) ? <PanelNote tone="warn">{t('panels.stayChange.noMoney')}</PanelNote> : null}
    </PanelFrame>
  );
}
