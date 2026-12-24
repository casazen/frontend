import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { BookingEditSettlement } from '@/features/bookings/components/booking-edit-settlement';
import { CancelBookingDialog } from '@/features/bookings/components/cancel-booking-dialog';
import { stayLockOf } from '@/features/bookings/lib/booking-change';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getBookingSourceLabel } from '@/lib/i18n-labels';
import { addDays, formatStayDate, nightsBetween } from '@/lib/stay-dates';
import { useBooking } from '@/queries/use-bookings';
import { useBookingMoveTargets, useMoveBooking } from '@/queries/use-booking-workspace';
import { useHostCalendar } from '@/queries/use-host-calendar';
import type { Booking, UpdateBookingDto } from '@/types';
import type { HostCalendarItem, HostCalendarStayItem } from '@/types/host-calendar.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelNote } from '../panel-parts';
import { useStayChange } from './use-stay-change';

const holdsNights = (item: HostCalendarItem): item is HostCalendarStayItem => item.type !== 'Service' && !(item.type === 'Booking' && item.status === 'CheckedOut');

export default function SameNightsPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const bookingId = item.row.conflictBookingId ?? item.bookingId ?? '';
  const booking = useBooking(bookingId, { fresh: true });
  const from = booking.data ? stayDateOf(booking.data.checkInDate) : '';
  const to = booking.data ? stayDateOf(booking.data.checkOutDate) : '';
  const calendar = useHostCalendar(booking.data ? { from, to, propertyId: booking.data.propertyId } : undefined);
  const [chosen, setChosen] = useState<string | null>(null);
  const queries = [booking, calendar];
  if (!booking.data || !calendar.data) {
    const failed = queries.some((query) => query.isError);
    return <PanelFrame loading={!failed} failed={failed && { onRetry: () => queries.forEach((query) => { if (query.isError) void query.refetch(); }) }} />;
  }

  const { propertyId, guest, source } = booking.data;
  const clashing = calendar.data.items.filter(holdsNights)
    .filter((other) => other.propertyId === propertyId && other.id !== bookingId && other.from < to && other.to > from);
  if (clashing.length === 0) return <PanelFrame title={t('panels.nights.title')}><PanelNote>{t('panels.nights.solved')}</PanelNote></PanelFrame>;

  const stays: Stay[] = [
    { id: bookingId, from, to, name: `${guest.firstName} ${guest.lastName}`.trim(), channel: getBookingSourceLabel(source, t) },
    ...clashing.flatMap((other) => (other.type === 'Booking'
      ? [{ id: other.id, from: other.from, to: other.to, name: other.guestName ?? other.bookingCode ?? '', channel: other.channelLabel ?? (other.channel ? getBookingSourceLabel(other.channel, t) : '') }]
      : [])),
  ];
  return (
    <SameNights stays={stays} fixed={clashing.filter((other) => other.type !== 'Booking')} chosen={chosen ?? (stays.length === 1 ? stays[0].id : null)}
      onChoose={setChosen} home={booking.data.propertyName ?? item.row.property?.name ?? ''} />
  );
}

interface Stay {
  id: string;
  from: string;
  to: string;
  name: string;
  channel: string;
}

interface SameNightsProps {
  stays: readonly Stay[];
  /** What only its own channel or its own page can move: the dates read from a calendar and the blocks. */
  fixed: readonly HostCalendarStayItem[];
  chosen: string | null;
  onChoose: (id: string) => void;
  home: string;
}

function SameNights({ stays, fixed, chosen, onChoose, home }: SameNightsProps) {
  const { t, i18n } = useTranslation();
  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'short' });
  const picker = (
    <>
      {fixed.map((other) => (
        <PanelNote key={other.id} tone="warn">
          {other.type === 'Ical'
            ? t('panels.nights.imported', { channel: other.feedLabel ?? (other.channel ? getBookingSourceLabel(other.channel, t) : t('ical.channels.Other')), dates: `${day(other.from)} – ${day(other.to)}` })
            : t('panels.nights.blocked', { dates: `${day(other.from)} – ${day(other.to)}` })}
        </PanelNote>
      ))}
      <PanelChoices legend={t('panels.nights.which')} legendVisible needed={chosen === null}>
        {stays.map((stay) => (
          <ChoiceCard key={stay.id} name="stay-to-move" value={stay.id} checked={chosen === stay.id} onChange={() => onChoose(stay.id)}
            title={stay.name} description={[stay.channel, `${day(stay.from)} – ${day(stay.to)}`].filter(Boolean).join(' · ')} />
        ))}
      </PanelChoices>
    </>
  );
  const moving = stays.find((stay) => stay.id === chosen);
  if (!moving) return <PanelFrame title={t('panels.nights.title')} subtitle={home} submitLabel={t('panels.nights.submitNone')} onSubmit={() => undefined}>{picker}</PanelFrame>;
  const freeFrom = [...stays, ...fixed].filter((other) => other.id !== moving.id).map((other) => other.to).sort().at(-1) ?? moving.to;
  return <ChosenStay key={moving.id} stay={moving} freeFrom={freeFrom} home={home} picker={picker} />;
}

interface ChosenStayProps {
  stay: Stay;
  freeFrom: string;
  home: string;
  picker: ReactNode;
}

function ChosenStay(props: ChosenStayProps) {
  const query = useBooking(props.stay.id, { fresh: true });
  return query.data
    ? <MoveStay booking={query.data} {...props} />
    : <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

const DATES = 'dates';
const CANCEL = 'cancel';

function MoveStay({ booking, stay, freeFrom, home, picker }: ChosenStayProps & { booking: Booking }) {
  const { t } = useTranslation();
  const { done } = usePanel();
  const { flags } = useFeatureFlags();
  const action = usePanelAction();
  const targets = useBookingMoveTargets(booking.id, Boolean(flags.plannerDragMove));
  const move = useMoveBooking(booking.id);
  const current = useBooking(booking.id);
  const stayChange = useStayChange(booking);
  const [where, setWhere] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const nights = nightsBetween(stay.from, stay.to);
  const [dates, setDates] = useState({ from: freeFrom, to: addDays(freeFrom, nights) });

  const homes = targets.data?.movable ? targets.data.targets.filter((target) => target.available) : [];
  const canChangeDates = stayLockOf(booking) === null;
  const canCancel = booking.changeOptions?.canCancel ?? true;
  const datesValid = dates.from !== '' && dates.to > dates.from;
  const change: UpdateBookingDto | null = where === DATES && datesValid ? {
    checkInDate: dates.from, checkOutDate: dates.to, numberOfGuests: booking.numberOfGuests,
    numberOfChildren: booking.numberOfChildren ?? 0, specialRequests: booking.specialRequests ?? '',
  } : null;
  const quote = stayChange.quoteOf(change);

  const submit = () => {
    if (where === CANCEL) {
      setCancelling(true);
      return;
    }
    void action.run(async () => {
      if (change) {
        if (!(await stayChange.apply(change))) return;
        return { title: t('panels.nights.moved', { name: stay.name }), body: quote && quote.action !== 'none' ? t('panels.stayChange.money') : undefined };
      }
      if (where === null || where === DATES) return;
      const moved = await move.mutateAsync(where);
      return {
        title: t('bookingWorkspace.moveUnit.done', { unit: homes.find((target) => target.propertyId === where)?.name ?? '' }),
        body: moved.openServiceRequests > 0 ? t('bookingWorkspace.moveUnit.openRequests', { count: moved.openServiceRequests, unit: home }) : undefined,
      };
    }, { fallback: t('bookingWorkspace.moveUnit.failed') });
  };

  const closeCancel = async (open: boolean) => {
    setCancelling(open);
    if (open) return;
    const { data } = await current.refetch();
    if (data?.status === 'Cancelled') done({ title: t('panels.nights.cancelled', { name: stay.name }) });
  };

  const nothing = !targets.isLoading && homes.length === 0 && !canChangeDates && !canCancel;
  return (
    <PanelFrame
      action={action}
      title={t('panels.nights.title')}
      subtitle={home}
      submitLabel={t(where === CANCEL ? 'panels.nights.cancelOpen' : stayChange.asksFirst(change) ? 'panels.stayChange.see' : 'panels.nights.submit', { name: stay.name })}
      submitVariant={where === CANCEL ? 'destructive' : undefined}
      submitDisabled={stayChange.refused(change)}
      onSubmit={nothing ? undefined : submit}
    >
      {picker}
      {nothing ? <PanelNote tone="warn">{t('panels.nights.atSource')}</PanelNote> : (
        <PanelChoices legend={t('panels.nights.where')} legendVisible needed={where === null}>
          {homes.map((target) => (
            <ChoiceCard key={target.propertyId} name="stay-goes-to" value={target.propertyId} checked={where === target.propertyId} onChange={() => setWhere(target.propertyId)} title={target.name} description={t('panels.nights.free')} />
          ))}
          {canChangeDates ? <ChoiceCard name="stay-goes-to" value={DATES} checked={where === DATES} onChange={() => setWhere(DATES)} title={t('panels.nights.otherDates')} /> : null}
          {canCancel ? <ChoiceCard name="stay-goes-to" value={CANCEL} checked={where === CANCEL} onChange={() => setWhere(CANCEL)} title={t('panels.nights.cancel')} description={t('panels.nights.cancelHint')} /> : null}
        </PanelChoices>
      )}
      {where === DATES ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('booking.detail.checkIn')}>
            <Input type="date" value={dates.from} data-panel-needed={dates.from ? undefined : ''}
              onChange={(event) => setDates({ from: event.target.value, to: event.target.value ? addDays(event.target.value, nights) : dates.to })} />
          </Field>
          <Field label={t('booking.detail.checkOut')} error={datesValid ? undefined : t('booking.validation.checkOutDate.afterCheckIn')}>
            <Input type="date" value={dates.to} min={dates.from ? addDays(dates.from, 1) : undefined} data-panel-needed={datesValid ? undefined : ''}
              onChange={(event) => setDates({ ...dates, to: event.target.value })} />
          </Field>
        </div>
      ) : null}
      {where !== null && where !== DATES && where !== CANCEL ? <PanelNote>{t('bookingWorkspace.moveUnit.notice')}</PanelNote> : null}
      {quote ? <PanelNote tone={quote.action === 'none' ? 'info' : 'warn'}><BookingEditSettlement quote={quote} /></PanelNote> : null}
      {stayChange.refused(change) ? <PanelNote tone="warn">{t('panels.stayChange.noMoney')}</PanelNote> : null}
      <CancelBookingDialog bookingId={booking.id} open={cancelling} onOpenChange={(open) => void closeCancel(open)} />
    </PanelFrame>
  );
}
