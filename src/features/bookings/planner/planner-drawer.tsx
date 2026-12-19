import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, ChevronDown, ChevronUp, ExternalLink, Flag, HandCoins, Mail, MessageSquare, MoreHorizontal, Phone } from 'lucide-react';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { canRecordPayment } from '@/features/payments/lib/record-payment';
import { StayPathStrip } from '@/features/stay-journey/stay-path-strip';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FROM_TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency } from '@/lib/utils';
import { useUnreadMessagesByBooking } from '@/queries/use-booking-messages';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingAttendanceBadge } from '../components/booking-attendance-badge';
import { BookingDrawerNextStep } from '../components/booking-drawer-next-step';
import { ChannelOriginBadge } from '../components/booking-origin-badge';
import { bookingCanOfferMove } from '../lib/booking-change';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { bookingSourceName } from '../lib/ota-stay';
import { BookingSentence } from '../workspace/booking-workspace-header';
import { MoveBookingDialog } from '../workspace/move-booking-dialog';
import { neighboursOf, usePlannerOrder } from './planner-order';
import { PlannerStayCard } from './planner-stay-card';

const CONTACT_LINK = 'inline-flex min-h-11 min-w-0 items-center gap-2 break-all text-sm hover:underline';

/** «Sposta» is the keyboard way to move a stay; on a phone, where nothing is dragged, it sits in the «…» menu of the panel. */
export function PlannerBookingDrawer({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const canReadPayments = hasPermission('short-rent', 'payment.read');
  const money = useBookingMoney(booking.id, canReadPayments);
  const unread = useUnreadMessagesByBooking().data?.get(booking.id) ?? 0;
  const [moveOpen, setMoveOpen] = useState(false);
  const guestName = `${booking.guest.firstName} ${booking.guest.lastName ?? ''}`.trim();
  const page = `${BOOKINGS_PATH}/${booking.id}`;
  const canMove = hasPermission('short-rent', 'booking.write') && bookingCanOfferMove(booking, flags.plannerDragMove);
  const canRecord = canRecordPayment(booking) && hasPermission('short-rent', 'payment.write') && (money.data?.toCollectFromGuest ?? 0) > 0;
  const amount = (value: number) => formatCurrency(value, money.data?.currency ?? booking.currency);
  const onPlanner = pathname.startsWith(`${BOOKINGS_PATH}/calendar`);
  const wideScreen = useMediaQuery(FROM_TABLET_QUERY);
  const moveInMenu = canMove && flags.plannerDragMove && !wideScreen;

  return (
    <div className="space-y-4 pb-2" data-testid="planner-booking-drawer">
      <BookingSteps bookingId={booking.id} />
      <div className="min-w-0 space-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {guestName ? <Monogram name={guestName} className="size-10 rounded-full" /> : null}
          <p className="min-w-0 break-words text-lg font-semibold">{guestName}</p>
          <BookingAttendanceBadge booking={booking} />
        </div>
        {money.data ? (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" data-testid="planner-drawer-head-money">
            <span>{t('planner.drawer.total')} <strong className="font-semibold tabular-nums">{amount(money.data.total)}</strong></span>
            {money.data.toCollect > 0 ? (
              <span className="rounded-md border border-warning-foreground/40 px-2 py-0.5 text-warning-foreground">
                {t('planner.drawer.toCollect')} <strong className="font-semibold tabular-nums">{amount(money.data.toCollect)}</strong>
              </span>
            ) : null}
          </p>
        ) : null}
        <BookingSentence booking={booking} />
        <ChannelOriginBadge booking={booking} className="flex w-fit" />
      </div>

      <BookingDrawerNextStep booking={booking} />

      <div className="grid grid-cols-2 gap-2">
        <Button asChild className="min-h-11">
          <Link to={page} data-testid="planner-drawer-open"><ExternalLink aria-hidden="true" />{t('planner.drawer.open')}</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={`${page}?tab=messages`} data-testid="planner-drawer-message">
            <MessageSquare aria-hidden="true" />{t('planner.drawer.message')}
            {unread > 0 ? (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground" data-testid="planner-drawer-unread">
                <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
                <span className="sr-only">{t('booking.messages.unread', { count: unread })}</span>
              </span>
            ) : null}
          </Link>
        </Button>
        {canRecord ? (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={`${page}?tab=payment`} data-testid="planner-drawer-record"><HandCoins aria-hidden="true" />{t('planner.drawer.record')}</Link>
          </Button>
        ) : null}
        {canMove && !moveInMenu ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setMoveOpen(true)} data-testid="planner-drawer-move">
            <ArrowRightLeft aria-hidden="true" />{t('planner.drawer.move')}
          </Button>
        ) : null}
        {moveInMenu ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" className="min-h-11" aria-label={t('planner.drawer.more')} data-testid="planner-drawer-more">
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setMoveOpen(true)} data-testid="planner-drawer-move">
                <ArrowRightLeft aria-hidden="true" />{t('planner.drawer.move')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {canMove ? <MoveBookingDialog booking={booking} open={moveOpen} onOpenChange={setMoveOpen} /> : null}

      {flags.stayJourney ? (
        <StayPathStrip bookingId={booking.id} onOpenStep={(step) => navigate(`${page}?step=${step}`)} />
      ) : null}

      {money.data ? <BalanceCard booking={booking} money={money.data} paymentsHref={`${page}?tab=payment`} /> : null}

      <PlannerStayCard booking={booking} />

      <GuestCard booking={booking} />

      <p className="hidden text-xs text-muted-foreground md:block" data-testid="planner-drawer-esc">
        {t(onPlanner ? 'planner.drawer.escPlanner' : 'planner.drawer.esc')}
      </p>
    </div>
  );
}

/** On a phone the panel covers the planner: the arrows go to the booking drawn before or after this one without closing it. */
function BookingSteps({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const wideScreen = useMediaQuery(FROM_TABLET_QUERY);
  const { previous, next } = neighboursOf(usePlannerOrder(), bookingId);
  if (wideScreen || (!previous && !next)) return null;
  return (
    <div className="flex justify-end gap-1" data-testid="planner-drawer-steps">
      <Button type="button" variant="ghost" size="icon" aria-label={t('planner.drawer.previous')} disabled={!previous} onClick={() => previous && drawer.open('booking', previous)} data-testid="planner-drawer-previous">
        <ChevronUp className="size-4" aria-hidden="true" />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={t('planner.drawer.next')} disabled={!next} onClick={() => next && drawer.open('booking', next)} data-testid="planner-drawer-next">
        <ChevronDown className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

function BalanceCard({ booking, money, paymentsHref }: { booking: Booking; money: BookingMoney; paymentsHref: string }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  const channel = booking.source && booking.source !== 'Direct' && booking.source !== 'Manual' ? bookingSourceName(booking, t) : null;
  const share = money.total > 0 ? Math.min(1, Math.max(0, money.collected / money.total)) : null;
  const payout = money.expectedPayout;
  const payoutText = !payout ? null
    : payout.source !== 'Channel' ? t('planner.drawer.payoutOther', { amount: amount(payout.amount) })
      : money.channelCommission !== null && money.channelCommission > 0
        ? t('planner.drawer.payout', { amount: amount(payout.amount), commission: amount(money.channelCommission) })
        : t('planner.drawer.payoutNoCommission', { amount: amount(payout.amount) });
  return (
    <section className="space-y-2 rounded-lg border bg-card p-3 text-sm" aria-labelledby="planner-drawer-balance" data-testid="planner-drawer-money">
      <div className="flex items-center gap-2">
        <h3 id="planner-drawer-balance" className="flex-1 font-semibold">{t('planner.drawer.balanceTitle')}</h3>
        <Link to={paymentsHref} className="text-sm font-medium text-primary-text underline-offset-4 hover:underline">{t('planner.drawer.paymentsLink')}</Link>
      </div>
      {share !== null ? (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success-foreground" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
      ) : null}
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">{t('planner.drawer.totalDue')}</dt>
        <dd className="text-end tabular-nums">{amount(money.total)}</dd>
        <dt className="text-muted-foreground">{t('planner.drawer.collected')}</dt>
        <dd className="text-end tabular-nums">{amount(money.collected)}</dd>
        <dt className="font-semibold">{t('planner.drawer.toCollect')}</dt>
        <dd className="text-end font-bold tabular-nums">{amount(money.toCollect)}</dd>
        {money.toCollectFromGuest > 0 ? (
          <>
            <dt className="ps-3 text-muted-foreground">{t('bookingWorkspace.split.fromGuest')}</dt>
            <dd className="text-end tabular-nums">{amount(money.toCollectFromGuest)}</dd>
          </>
        ) : null}
        {money.toCollectFromChannel > 0 ? (
          <>
            <dt className="ps-3 text-muted-foreground">{channel ? t('planner.drawer.fromChannelNamed', { channel }) : t('bookingWorkspace.split.fromChannel')}</dt>
            <dd className="text-end tabular-nums">{amount(money.toCollectFromChannel)}</dd>
          </>
        ) : null}
      </dl>
      {payoutText ? <p className="text-xs text-muted-foreground" data-testid="planner-drawer-payout">{payoutText}</p> : null}
    </section>
  );
}

function GuestCard({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { email, phone, country: code } = booking.guest;
  const country = code && /^[a-z]{2}$/i.test(code) ? new Intl.DisplayNames([i18n.language], { type: 'region' }).of(code.toUpperCase()) : code;
  if (!email && !phone && !country) return null;
  return (
    <section className="rounded-lg border bg-card p-3" aria-labelledby="planner-drawer-guest" data-testid="planner-drawer-guest">
      <h3 id="planner-drawer-guest" className="text-sm font-semibold">{t('planner.drawer.guestTitle')}</h3>
      <div className="flex flex-col">
        {email ? (
          <a href={`mailto:${email}`} className={CONTACT_LINK}>
            <Mail aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />{email}
          </a>
        ) : null}
        {phone ? (
          <a href={`tel:${phone}`} className={CONTACT_LINK}>
            <Phone aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />{phone}
          </a>
        ) : null}
        {country ? (
          <p className="flex min-h-11 items-center gap-2 text-sm">
            <Flag aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span><span className="sr-only">{t('booking.detail.guestCountry')} </span>{country}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
