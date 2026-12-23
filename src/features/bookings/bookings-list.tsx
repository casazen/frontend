import { useMemo } from 'react';
import { CalendarDays, Check, Clock, DoorClosed, DoorOpen, Send, Users, X, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListColumn, ListMenuEntry, ListRowAction } from '@/components/shared/list-view/list-types';
import { Link } from 'react-router-dom';
import { BookingAttendanceBadge } from './components/booking-attendance-badge';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import type { BookingFlowSettings } from '@/types/booking-flow.types';
import { canOpenCheckOut, canRegisterArrival, isNoShow } from './lib/stay-actions';
import { displayableMediaUrls } from '@/lib/media-url';
import { getBookingStatusLabel } from '@/lib/i18n-labels';
import { addDays, formatRomeDateTime, formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { BOOKING_ORIGINS, type BookingChannel, type BookingListItem } from '@/types';
import { ChannelName, OtaBadge } from './components/booking-facts';
import { BookingLabelChip } from './components/booking-label-chip';
import { ChannelOriginBadge } from './components/booking-origin-badge';
import type { BookingLabel } from '@/types/booking-label.types';
import { bookingCanCancel } from './lib/booking-change';
import { bookingNights, stayDateOf } from './lib/booking-price';
import { BOOKINGS_PATH, CHECK_IN_CHOICES, DEFAULT_BOOKING_CHIP } from './lib/booking-list-query';
import { bookingChannelName, bookingChannelText, bookingSourceName, CHANNEL_ICONS, channelOf, needsOtaReview } from './lib/ota-stay';

export interface BookingRowHandlers {
  arrival: (booking: BookingListItem) => void;
  accept: (booking: BookingListItem) => void;
  decline: (booking: BookingListItem) => void;
  cancel: (booking: BookingListItem) => void;
  sendLink: (booking: BookingListItem) => void;
}

interface BookingsListOptions {
  canWrite: boolean;
  flow?: Pick<BookingFlowSettings, 'arrivalMode' | 'departureMode'>;
  properties: readonly { id: string; name: string; photoUrls?: readonly string[] }[];
  handlers: BookingRowHandlers;
  workspace?: boolean;
  labels?: readonly BookingLabel[];
}

const CHANNELS: readonly BookingChannel[] = ['Direct', 'Manual', 'Airbnb', 'BookingCom', 'Expedia', 'Vrbo', 'TripAdvisor', 'Agoda', 'Other'];

const guestName = (booking: BookingListItem) => `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim();
const bookingPath = (booking: BookingListItem) => `${BOOKINGS_PATH}/${booking.id}`;
const isAwaitingHost = (booking: BookingListItem) => booking.status === 'Pending' && booking.onSiteRequestState === 'AwaitingHostApproval';
const canAccept = (booking: BookingListItem) => isAwaitingHost(booking) || (booking.status === 'Pending' && booking.source === 'Manual');

const PAYMENT_TEXT: Record<BookingListItem['paymentState'], string> = {
  Paid: 'text-success-foreground',
  Partial: 'text-warning-foreground',
  None: 'text-foreground/70',
  Refunded: 'text-info-foreground',
};

/**
 * The list of the bookings (SR-04): the unified list in `server` mode, in the words of the host. A server filters it, orders it
 * and pages it (`GET /api/bookings/search`), so the list shows the rows as they come.
 *
 * Five columns: the guest with the property, the dates with the nights, the channel, the state (and, for a request, until when
 * to answer) and the total. The e-mail, the payment and the code are there for who asks for them. The online check-in has no
 * column: the rows do not carry it, and it is not made up (the filter on it exists, the API narrows by it).
 * With the booking workspace the guest cell carries the short code and the booking code, the dates carry nights and guests, the
 * payment is a sixth column shown by default before the total, and check-in, check-out and guests can be added.
 *
 * The chips are the views of the API: their ids travel in the address (`?chip=toConfirm`) and in the request (`view=toConfirm`).
 */
export function useBookingsList({ canWrite, properties, handlers, flow, workspace = false, labels }: BookingsListOptions) {
  const { t, i18n } = useTranslation();

  return useMemo(() => {
    const language = i18n.language;
    const propertyOf = (booking: BookingListItem) => booking.propertyName || null;
    const photos = new Map(properties.map((property) => [property.id, displayableMediaUrls(property.photoUrls)]));
    const cover = (booking: BookingListItem, className = 'h-10 w-14') => {
      const urls = photos.get(booking.propertyId);
      return urls?.length ? <PropertyThumb hideFallback photoUrls={urls} className={className} /> : undefined;
    };
    const today = todayInRome();
    const thisYear = today.slice(0, 4);
    const day = (value: string) => {
      const stay = stayDateOf(value);
      return formatStayDate(stay, language, stay.startsWith(thisYear) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
    };
    const range = (booking: BookingListItem) => (
      <Link to={bookingPath(booking)} data-testid="booking-dates-link"
        title={t('booking.openForGuest', { name: guestName(booking) || t('compliance.checkout.guestFallback') })}
        className="inline-flex min-h-11 flex-wrap items-center gap-x-1.5 font-semibold tabular-nums text-info-foreground underline underline-offset-4 focus-visible:outline-2">
        <span className="sr-only">{t('booking.openForGuest', { name: guestName(booking) || t('compliance.checkout.guestFallback') })} </span>
        <time dateTime={stayDateOf(booking.checkInDate)}>{day(booking.checkInDate)}</time>
        <span className="text-muted-foreground">→</span>
        <time dateTime={stayDateOf(booking.checkOutDate)}>{day(booking.checkOutDate)}</time>
      </Link>
    );
    const nights = (booking: BookingListItem) => t('booking.list.nights', { count: bookingNights(booking) });
    const respondText = (booking: BookingListItem) =>
      booking.respondBy ? t('booking.list.respondBy', { date: formatRomeDateTime(booking.respondBy, language) }) : t('booking.requests.state.AwaitingHostApproval');

    const requestLine = (booking: BookingListItem) => {
      if (booking.onSiteRequestState === 'AwaitingHostApproval') {
        return (
          <span data-testid="booking-request-badge" className="text-xs font-medium text-warning-foreground">
            {respondText(booking)}
          </span>
        );
      }
      if (booking.onSiteRequestState === 'AwaitingGuestEmail') {
        return (
          <span data-testid="booking-request-badge" className="text-xs text-foreground/70">
            {t('booking.requests.state.AwaitingGuestEmail')}
          </span>
        );
      }
      return null;
    };

    // With the booking workspace the payment is a column of its own, shown by default before the total, as in the mockup.
    const paymentColumn: ListColumn<BookingListItem> = {
      id: 'payment',
      label: t('booking.list.columns.payment'),
      default: workspace,
      render: (booking) => (
        <div className="min-w-0" data-testid="booking-row-payment">
          <span className={cn(workspace && 'font-medium', workspace && PAYMENT_TEXT[booking.paymentState])}>{t(`booking.list.payment.${booking.paymentState}`)}</span>
          {booking.paidAmount ? <span className="block text-sm text-foreground/70">{formatCurrency(booking.paidAmount, booking.currency)}</span> : null}
        </div>
      ),
      csv: (booking) => t(`booking.list.payment.${booking.paymentState}`),
    };

    const channelCell = (booking: BookingListItem) => {
      const detail = bookingChannelText(booking, t);
      return (
        <div className="flex min-w-0 items-start gap-2" data-testid="booking-source">
          <div className="min-w-0">
            <span className="inline-flex max-w-full items-center gap-2">
              <ChannelName name={bookingSourceName(booking, t)} brand={booking.source} origin={booking.origin} icon={CHANNEL_ICONS[channelOf(booking.channel)]} />
              {booking.otaSource ? <OtaBadge /> : null}
            </span>
            {detail ? (
              <span className="block break-words text-xs text-foreground/70" data-testid="booking-channel">
                {detail}
              </span>
            ) : null}
            <ChannelOriginBadge booking={booking} className="mt-1 flex w-fit" />
          </div>
        </div>
      );
    };

    const primaryOf = (booking: BookingListItem): ListRowAction | null => {
      if (!canWrite) return null;
      if (canAccept(booking)) {
        return { id: 'accept', label: t('booking.list.actions.accept'), icon: Check, variant: 'default', onSelect: () => handlers.accept(booking) };
      }
      if ((flow?.arrivalMode === 'Manual' || isNoShow(booking)) && canRegisterArrival(booking, today)) {
        return { id: 'arrival', label: t('booking.arrival.action'), icon: DoorOpen, testId: 'booking-row-register-arrival', onSelect: () => handlers.arrival(booking) };
      }
      if (!isNoShow(booking) && flow?.departureMode === 'Manual' && canOpenCheckOut(booking, today) && stayDateOf(booking.checkOutDate) <= today) {
        return { id: 'departure', label: t('booking.list.actions.departure'), icon: DoorClosed, href: `${bookingPath(booking)}/checkout`, testId: 'booking-row-checkout' };
      }
      return null;
    };

    return defineList<BookingListItem>({
      key: 'bookings',
      wideDefaultColumns: workspace,
      title: t('booking.list.title'),
      rowKey: (booking) => booking.id,
      rowLabel: guestName,
      columns: [
        {
          id: 'guest',
          label: t('booking.list.columns.guestAndProperty'),
          default: true,
          always: true,
          rowHeader: true,
          sort: guestName,
          render: (booking, cell) => (
            <div className="flex min-w-0 items-center gap-3">
              {cover(booking)}
              <div className="min-w-0">
                {cell.open(<span className="font-semibold">{guestName(booking) || t('compliance.checkout.guestFallback')}</span>)}
                {workspace ? (
                  <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-foreground/70" data-testid="booking-row-codes">
                    {booking.propertyShortCode ? <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs font-semibold text-foreground">{booking.propertyShortCode}</span> : null}
                    {propertyOf(booking)}
                    <code className="whitespace-nowrap text-xs">{booking.propertyName ? '· ' : ''}{booking.bookingCode}</code>
                  </span>
                ) : (
                  <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-foreground/70">
                    {propertyOf(booking)}
                    <span className="whitespace-nowrap">{booking.propertyName ? '· ' : ''}{t('booking.list.guestCount', { count: booking.numberOfGuests })}</span>
                  </span>
                )}
              </div>
            </div>
          ),
          csv: (booking) => [guestName(booking), booking.propertyName].filter(Boolean).join(' · '),
        },
        {
          id: 'dates',
          label: t('booking.list.columns.dates'),
          default: true,
          sort: (booking) => stayDateOf(booking.checkInDate),
          render: (booking) => workspace ? (
            <div className="min-w-0">
              {range(booking)}
              <span className="block text-sm text-foreground/70" data-testid="booking-row-stay">
                {nights(booking)} · {t('booking.list.guestCount', { count: booking.numberOfGuests })}
              </span>
            </div>
          ) : (
            <div className="min-w-0">
              {range(booking)}
              <span className="ml-2 text-sm text-foreground/70">{nights(booking)}</span>
            </div>
          ),
          csv: (booking) => `${stayDateOf(booking.checkInDate)} → ${stayDateOf(booking.checkOutDate)}`,
        },
        { id: 'channel', label: t('booking.list.columns.channel'), default: true, render: channelCell, csv: (booking) => bookingSourceName(booking, t) },
        {
          id: 'status',
          label: t('booking.list.columns.status'),
          default: true,
          sort: (booking) => booking.status,
          render: (booking) => (
            <div className="flex min-w-0 flex-col items-start gap-1">
              <BookingAttendanceBadge booking={booking} />
              {requestLine(booking)}
              {needsOtaReview(booking) ? (
                <span data-testid="booking-ota-review-badge" className="text-xs font-semibold text-danger-foreground">
                  {t('booking.otaReview.badge')}
                </span>
              ) : null}
              {booking.labels?.length ? (
                <span className="flex min-w-0 flex-wrap gap-1" data-testid="booking-row-labels">
                  {booking.labels.map((label) => <BookingLabelChip key={label.id} label={label} />)}
                </span>
              ) : null}
            </div>
          ),
          csv: (booking) => isNoShow(booking) ? t('checkin.wizard.notExpected.NoShow.title') : getBookingStatusLabel(booking.status, t),
        },
        ...(workspace ? [paymentColumn] : []),
        {
          id: 'total',
          label: t('booking.list.columns.total'),
          default: true,
          align: 'end',
          sort: (booking) => booking.totalPrice,
          render: (booking) => (
            <span className="flex flex-col items-end gap-0.5">
              <span className="whitespace-nowrap font-semibold tabular-nums">{formatCurrency(booking.totalPrice, booking.currency)}</span>
              {!workspace && booking.paymentState && booking.status !== 'Cancelled' ? (
                <span className={cn('whitespace-nowrap text-xs font-medium', PAYMENT_TEXT[booking.paymentState])}>{t(`booking.list.payment.${booking.paymentState}`)}</span>
              ) : null}
            </span>
          ),
          csv: (booking) => booking.totalPrice,
        },
        { id: 'email', label: t('booking.list.columns.email'), render: (booking) => booking.guest?.email || '—', csv: (booking) => booking.guest?.email },
        ...(workspace ? [] : [paymentColumn]),
        { id: 'code', label: t('booking.list.columns.code'), render: (booking) => <code className="text-sm">{booking.bookingCode}</code>, csv: (booking) => booking.bookingCode },
        ...(workspace
          ? [
            { id: 'checkIn', label: t('booking.list.columns.checkIn'), render: (booking: BookingListItem) => day(booking.checkInDate), csv: (booking: BookingListItem) => stayDateOf(booking.checkInDate) },
            { id: 'checkOut', label: t('booking.list.columns.checkOut'), render: (booking: BookingListItem) => day(booking.checkOutDate), csv: (booking: BookingListItem) => stayDateOf(booking.checkOutDate) },
            { id: 'guests', label: t('booking.list.columns.guests'), align: 'end' as const, render: (booking: BookingListItem) => booking.numberOfGuests, csv: (booking: BookingListItem) => booking.numberOfGuests },
          ]
          : []),
      ],

      search: { label: t('booking.list.searchLabel'), placeholder: t('booking.list.searchPlaceholder') },
      chips: [
        { id: 'all', counted: 'always', label: t('booking.list.chips.all') },
        { id: 'toConfirm', counted: 'always', label: t('booking.list.chips.toConfirm'), urgent: true, hint: t('booking.list.chips.toConfirmHint') },
        { id: 'upcoming', counted: 'always', label: t('booking.list.chips.upcoming') },
        { id: 'inProgress', counted: 'always', label: t('booking.list.chips.inProgress') },
        { id: 'completed', counted: 'always', label: t('booking.list.chips.completed') },
        { id: 'cancelled', counted: 'always', label: t('booking.list.chips.cancelled') },
      ],
      defaultChip: DEFAULT_BOOKING_CHIP,
      filters: [
        {
          id: 'property',
          type: 'select',
          label: t('booking.list.filters.property'),
          allLabel: t('booking.list.filters.allProperties'),
          options: properties.map((property) => ({ value: property.id, label: property.name })),
        },
        {
          id: 'channel',
          type: 'multi',
          label: t('booking.list.filters.channel'),
          options: CHANNELS.map((channel) => ({ value: channel, label: bookingChannelName(channel, t), icon: CHANNEL_ICONS[channel] })),
        },
        {
          id: 'origin',
          type: 'multi',
          label: t('booking.list.filters.origin'),
          options: BOOKING_ORIGINS.map((origin) => ({ value: origin, label: t(`booking.origin.${origin}`) })),
        },
        { id: 'arrival', type: 'date', label: t('booking.list.filters.arrival') },
        {
          id: 'checkin',
          type: 'select',
          label: t('booking.list.filters.checkIn'),
          allLabel: t('booking.list.filters.checkInAll'),
          options: CHECK_IN_CHOICES.map((choice) => ({ value: choice, label: t(`booking.list.filters.checkInChoices.${choice}`) })),
        },
        ...(labels?.length
          ? [{
            id: 'label',
            type: 'select' as const,
            label: t('bookingLabels.columns.label'),
            allLabel: t('bookingLabels.all'),
            options: labels.map((label) => ({ value: label.id, label: label.name })),
          }]
          : []),
      ],
      views: [
        { id: 'arrivalsWeek', label: t('booking.list.views.arrivalsWeek'), state: { chip: 'upcoming', filters: { arrival: `${addDays(today, 1)}..${addDays(today, 7)}` } } },
        { id: 'documents', label: t('booking.list.views.documents'), state: { chip: 'all', filters: { checkin: 'waiting' } } },
        { id: 'direct', label: t('booking.list.views.direct'), state: { chip: 'all', filters: { channel: 'Direct' } } },
      ],

      primaryAction: primaryOf,
      menu: (booking) => {
        const entries: ListMenuEntry[] = [];
        if (!canWrite) return entries;
        if (!isNoShow(booking) && (booking.status === 'Confirmed' || booking.status === 'CheckedIn')) {
          entries.push({ id: 'sendLink', label: t('booking.list.actions.sendLink'), icon: Send, onSelect: () => handlers.sendLink(booking) });
        }
        if (isAwaitingHost(booking)) {
          entries.push({ id: 'decline', label: t('booking.list.actions.decline'), icon: X, onSelect: () => handlers.decline(booking) });
        }
        if (bookingCanCancel(booking)) {
          if (entries.length > 0) entries.push('separator');
          entries.push({ id: 'cancel', label: t('booking.cancel.action'), icon: XCircle, danger: true, onSelect: () => handlers.cancel(booking) });
        }
        return entries;
      },
      bulk: ['export'],

      card: (booking) => ({
        title: guestName(booking) || t('compliance.checkout.guestFallback'),
        sub: propertyOf(booking),
        hideLeadOnPhone: true,
        lead: cover(booking, 'h-12 w-16'),
        status: <BookingAttendanceBadge booking={booking} />,
        meta: [
          { icon: CalendarDays, text: <>{range(booking)} · {nights(booking)}</>, label: t('booking.list.columns.dates') },
          { icon: Users, text: String(booking.numberOfGuests), label: t('booking.list.columns.guests') },
          { text: formatCurrency(booking.totalPrice, booking.currency), label: t('booking.list.columns.total') },
          ...(isAwaitingHost(booking) ? [{ icon: Clock, text: respondText(booking) }] : []),
        ],
        foot: channelCell(booking),
      }),
      swipe: (booking) => {
        const primary = primaryOf(booking);
        return primary ? { left: { id: primary.id, label: primary.label, icon: primary.icon, tone: 'success', href: primary.href, onSelect: primary.onSelect } } : undefined;
      },

      rowHref: bookingPath,
      detail: { drawerKind: 'booking' },
      rowTone: (booking) => (isAwaitingHost(booking) ? 'urgent' : booking.status === 'CheckedOut' || booking.status === 'Cancelled' ? 'done' : undefined),
      cardsUntil: 'xl',
      csv: { fileName: 'prenotazioni' },

      empty: {
        icon: CalendarDays,
        title: t('booking.list.emptyTitle'),
        description: t('booking.list.emptyDescription'),
        action: canWrite ? { label: t('booking.list.newBooking'), href: `${BOOKINGS_PATH}/create` } : undefined,
      },
      noResults: { title: t('booking.list.noResultsTitle'), description: t('booking.list.noResultsDescription') },
      countLabel: (count) => t('booking.list.count', { count }),
    });
  }, [t, i18n.language, canWrite, properties, handlers, flow, workspace, labels]);
}
