import { Fragment, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight, ChevronUp, CircleEuro, Copy, ExternalLink, Mail, MessageSquare, MoreHorizontal, Move, Phone, Users, Wallet } from 'lucide-react';
import type { DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { canRecordPayment } from '@/features/payments/lib/record-payment';
import { StayPathStrip } from '@/features/stay-journey/stay-path-strip';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FROM_TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useUnreadMessagesByBooking } from '@/queries/use-booking-messages';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import { useBooking } from '@/queries/use-bookings';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import type { HostCalendarItemChannel } from '@/types/host-calendar.types';
import { BookingAttendanceBadge } from '../components/booking-attendance-badge';
import { BookingDrawerNextStep } from '../components/booking-drawer-next-step';
import { ChannelOriginBadge } from '../components/booking-origin-badge';
import { bookingCanOfferMove } from '../lib/booking-change';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { bookingNights, stayDateOf } from '../lib/booking-price';
import { bookingSourceName } from '../lib/ota-stay';
import { MoveBookingDialog } from '../workspace/move-booking-dialog';
import { channelCode } from './planner-model';
import { neighboursOf, usePlannerOrder } from './planner-order';
import { PlannerStayCard } from './planner-stay-card';
import './planner.css';

export function PlannerBookingDrawer({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const money = useBookingMoney(booking.id, hasPermission('short-rent', 'payment.read'));
  const wideScreen = useMediaQuery(FROM_TABLET_QUERY);
  const guestName = guestNameOf(booking);
  const page = `${BOOKINGS_PATH}/${booking.id}`;
  const amount = (value: number) => formatAmount(value, money.data?.currency ?? booking.currency);
  const channel = channelCode((booking.source ?? undefined) as HostCalendarItemChannel | undefined);
  const channelName = booking.source ? bookingSourceName(booking, t) : '';

  return (
    <div className="flex flex-col gap-4 pb-2" data-testid="planner-booking-drawer">
      {wideScreen ? null : <PageLink to={page}>{t('detailDrawer.openShort')}</PageLink>}
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          {guestName ? <Monogram name={guestName} className="size-10 rounded-full bg-(--terra-100) text-(--terra-800)" /> : null}
          <h2 className="min-w-0 break-words font-sans text-xl font-semibold tracking-tight">{guestName}</h2>
          <BookingAttendanceBadge booking={booking} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-sm" data-testid="planner-drawer-head-money">
          <span className="inline-flex items-center gap-1.5"><Users aria-hidden="true" className="size-4" />{t('booking.list.guestCount', { count: booking.numberOfGuests })}</span>
          {money.data ? (
            <>
              <span>{t('planner.drawer.total')} <strong className="font-semibold tabular-nums">{amount(money.data.total)}</strong></span>
              {money.data.toCollect > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-warning bg-warning-soft px-2 py-0.5 text-warning-foreground">
                  <CircleEuro aria-hidden="true" className="size-4" />
                  {t('planner.drawer.toCollect')} <strong className="font-semibold tabular-nums">{amount(money.data.toCollect)}</strong>
                </span>
              ) : null}
            </>
          ) : null}
        </div>
        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] text-foreground/85" data-testid="planner-drawer-sentence">
          {booking.bookingCode ? <><span className="font-mono">{booking.bookingCode}</span><span aria-hidden="true">·</span></> : null}
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {booking.propertyShortCode ? <span className="planner-code">{booking.propertyShortCode}</span> : null}
            <span className="min-w-0 break-words">{booking.propertyName}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>{stayRangeOf(booking, i18n.language)} · {t('booking.list.nights', { count: bookingNights(booking) })}</span>
        </p>
        {channelName ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[0.8125rem]">
            {channel ? <span className="planner-channel" aria-hidden="true">{channel}</span> : null}
            <span>{channelName}</span>
            {booking.externalCode ? <OtaCode code={booking.externalCode} /> : null}
            <ChannelOriginBadge booking={booking} className="flex w-fit" />
          </div>
        ) : null}
      </div>

      <BookingDrawerNextStep booking={booking} />

      {wideScreen ? <PlannerDrawerActions booking={booking} /> : null}

      {flags.stayJourney ? (
        <StayPathStrip bookingId={booking.id} asList={!wideScreen} onOpenStep={(step) => navigate(`${page}?step=${step}`)} />
      ) : null}

      {money.data ? <BalanceCard booking={booking} money={money.data} paymentsHref={`${page}?tab=payment`} boxed={!wideScreen} /> : null}

      <PlannerStayCard booking={booking} />

      <GuestCard booking={booking} />

      {wideScreen ? null : <PageLink to={page}>{t('detailDrawer.openPage')}</PageLink>}
    </div>
  );
}

const formatAmount = (value: number, currency: string) => new Intl.NumberFormat('it-IT', { style: 'currency', currency, useGrouping: 'always' }).format(value);

const guestNameOf = (booking: Booking) => `${booking.guest.firstName} ${booking.guest.lastName ?? ''}`.trim();

function stayRangeOf(booking: Booking, language: string): string {
  const from = stayDateOf(booking.checkInDate);
  const to = stayDateOf(booking.checkOutDate);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const year = to.slice(0, 4) === todayInRome().slice(0, 4) ? {} : { year: 'numeric' as const };
  return `${formatStayDate(from, language, { weekday: 'short', day: 'numeric', ...(sameMonth ? {} : { month: 'short' }) })} → ${formatStayDate(to, language, { weekday: 'short', day: 'numeric', month: 'short', ...year })}`;
}

function PageLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-(--terra-800)">
      {children}<ChevronRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

function OtaCode({ code }: { code: string }) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t('bookingWorkspace.codeCopied'));
    } catch {
      toast.error(t('bookingWorkspace.copyFailed'));
    }
  };
  return (
    <>
      <span className="break-all rounded border bg-muted px-1.5 py-0.5 font-mono">{code}</span>
      <Button type="button" variant="ghost" size="sm" className="px-2 [&_svg]:size-4" onClick={() => void copy()} data-testid="planner-drawer-copy-code">
        <Copy aria-hidden="true" />{t('planner.drawer.copyCode')}
      </Button>
    </>
  );
}

/** «Sposta» is the keyboard way to move a stay; on a phone, where nothing is dragged, it sits in the «…» menu of the panel. */
export function PlannerDrawerActions({ booking, phone = false }: { booking: Booking; phone?: boolean }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const money = useBookingMoney(booking.id, hasPermission('short-rent', 'payment.read'));
  const unread = useUnreadMessagesByBooking().data?.get(booking.id) ?? 0;
  const [moveOpen, setMoveOpen] = useState(false);
  const page = `${BOOKINGS_PATH}/${booking.id}`;
  const canMove = hasPermission('short-rent', 'booking.write') && bookingCanOfferMove(booking, flags.plannerDragMove);
  const canRecord = canRecordPayment(booking) && hasPermission('short-rent', 'payment.write') && (money.data?.toCollectFromGuest ?? 0) > 0;
  const size = phone ? 'default' : 'sm';
  const wide = phone ? 'min-w-0 flex-1 px-2' : undefined;

  return (
    <div className={phone ? 'flex shrink-0 gap-2 border-t bg-card px-4 py-2.5' : 'flex flex-wrap items-center gap-2 [&_svg]:size-4'} data-testid="planner-drawer-actions">
      {phone ? null : (
        <Button asChild size={size}>
          <Link to={page} data-testid="planner-drawer-open"><ExternalLink aria-hidden="true" />{t('planner.drawer.open')}</Link>
        </Button>
      )}
      <Button asChild variant="outline" size={size} className={wide}>
        <Link to={`${page}?tab=messages`} data-testid="planner-drawer-message">
          {phone ? null : <MessageSquare aria-hidden="true" />}{t('planner.drawer.message')}
          {unread > 0 ? (
            <span className={phone ? undefined : 'inline-flex min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] font-bold leading-4.5 text-primary-foreground'} data-testid="planner-drawer-unread">
              <span aria-hidden="true">{phone ? '· ' : ''}{unread > 99 ? '99+' : unread}</span>
              <span className="sr-only">{t('booking.messages.unread', { count: unread })}</span>
            </span>
          ) : null}
        </Link>
      </Button>
      {canRecord ? (
        <Button asChild variant="outline" size={size} className={wide}>
          <Link to={`${page}?tab=payment`} data-testid="planner-drawer-record">{phone ? null : <Wallet aria-hidden="true" />}{t('planner.drawer.record')}</Link>
        </Button>
      ) : null}
      {canMove && !phone ? (
        <Button type="button" variant="outline" size={size} onClick={() => setMoveOpen(true)} data-testid="planner-drawer-move">
          <Move aria-hidden="true" />{t('planner.drawer.move')}
        </Button>
      ) : null}
      {canMove && phone ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" className="px-4" aria-label={t('planner.drawer.more')} data-testid="planner-drawer-more">
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setMoveOpen(true)} data-testid="planner-drawer-move">
              <Move aria-hidden="true" />{t('planner.drawer.move')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {canMove ? <MoveBookingDialog booking={booking} open={moveOpen} onOpenChange={setMoveOpen} /> : null}
    </div>
  );
}

export function PlannerDrawerPhoneActions({ id }: DetailTitleProps) {
  const { data: booking } = useBooking(id);
  return booking ? <PlannerDrawerActions booking={booking} phone /> : null;
}

export function PlannerDrawerUnit({ id }: DetailTitleProps) {
  const code = useBooking(id).data?.propertyShortCode;
  return code ? <span className="md:hidden"> · {code}</span> : null;
}

export function PlannerDrawerNote() {
  const { t } = useTranslation();
  const onPlanner = useLocation().pathname.startsWith(`${BOOKINGS_PATH}/calendar`);
  return <span data-testid="planner-drawer-esc">{t(onPlanner ? 'planner.drawer.escPlanner' : 'planner.drawer.esc')}</span>;
}

/** On a phone the panel covers the planner: the arrows go to the booking drawn before or after this one without closing it. */
export function PlannerDrawerSteps({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const { previous, next } = neighboursOf(usePlannerOrder(), id);
  if (!previous && !next) return null;
  return (
    <div className="flex shrink-0" data-testid="planner-drawer-steps">
      <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t('planner.drawer.previous')} disabled={!previous} onClick={() => previous && drawer.open('booking', previous)} data-testid="planner-drawer-previous">
        <ChevronUp className="size-5" aria-hidden="true" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t('planner.drawer.next')} disabled={!next} onClick={() => next && drawer.open('booking', next)} data-testid="planner-drawer-next">
        <ChevronDown className="size-5" aria-hidden="true" />
      </Button>
    </div>
  );
}

const CARD = 'flex flex-col gap-2.5 rounded-lg border bg-card px-4 py-3.5 text-sm';
const CARD_TITLE = 'flex-1 font-sans text-[0.9375rem] font-semibold';

function BalanceCard({ booking, money, paymentsHref, boxed }: { booking: Booking; money: BookingMoney; paymentsHref: string; boxed: boolean }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatAmount(value, money.currency);
  const channel = booking.source && booking.source !== 'Direct' && booking.source !== 'Manual' ? bookingSourceName(booking, t) : null;
  const guestTax = money.lines.filter((line) => line.kind === 'TouristTax' && line.payer === 'Guest').reduce((sum, line) => sum + line.amount, 0);
  const onlyTaxLeft = guestTax > 0 && Math.abs(guestTax - money.toCollectFromGuest) < 0.005;
  const guestPart = !onlyTaxLeft ? t('bookingWorkspace.split.fromGuest')
    : t(stayDateOf(booking.checkInDate) >= todayInRome() ? 'planner.drawer.fromGuestTaxOnArrival' : 'planner.drawer.fromGuestTax');
  const afterStay = money.expectedPayout?.source === 'Channel' && !!money.expectedPayout.expectedOn && stayDateOf(money.expectedPayout.expectedOn) >= stayDateOf(booking.checkOutDate);
  const part = boxed ? 'text-xs text-foreground/80' : 'ps-3.5 text-muted-foreground';
  const share = money.total > 0 ? Math.min(1, Math.max(0, money.collected / money.total)) : null;
  const payout = money.expectedPayout;
  const payoutText = !payout ? null
    : payout.source !== 'Channel' ? t('planner.drawer.payoutOther', { amount: amount(payout.amount) })
      : money.channelCommission !== null && money.channelCommission > 0
        ? t('planner.drawer.payout', { amount: amount(payout.amount), commission: amount(money.channelCommission) })
        : t('planner.drawer.payoutNoCommission', { amount: amount(payout.amount) });
  return (
    <section className={CARD} aria-labelledby="planner-drawer-balance" data-testid="planner-drawer-money">
      <div className="flex items-center gap-2">
        <h3 id="planner-drawer-balance" className={CARD_TITLE}>{t('planner.drawer.balanceTitle')}</h3>
        <Link to={paymentsHref} className="text-[0.8125rem] font-semibold text-(--terra-800) underline-offset-4 hover:underline">{t('planner.drawer.paymentsLink')}</Link>
      </div>
      {share !== null && !boxed ? (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
      ) : null}
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5">
        <dt className="text-muted-foreground">{t('planner.drawer.totalDue')}</dt>
        <dd className="text-end font-medium tabular-nums">{amount(money.total)}</dd>
        <dt className="text-muted-foreground">{t('planner.drawer.collected')}</dt>
        <dd className="text-end font-medium tabular-nums">{amount(money.collected)}</dd>
      </dl>
      <dl className={cn('grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5', boxed ? 'rounded-md border border-warning bg-warning-soft px-2.5 py-2' : '-mt-1')}>
        <dt className="font-semibold">{t('planner.drawer.toCollect')}</dt>
        <dd className="text-end font-bold tabular-nums">{amount(money.toCollect)}</dd>
        {money.toCollectFromGuest > 0 ? (
          <>
            <dt className={part}>{guestPart}</dt>
            <dd className="text-end font-medium tabular-nums">{amount(money.toCollectFromGuest)}</dd>
          </>
        ) : null}
        {money.toCollectFromChannel > 0 ? (
          <>
            <dt className={part}>{channel ? t(afterStay ? 'planner.drawer.fromChannelAfterStay' : 'planner.drawer.fromChannelNamed', { channel }) : t('bookingWorkspace.split.fromChannel')}</dt>
            <dd className="text-end font-medium tabular-nums">{amount(money.toCollectFromChannel)}</dd>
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
  const language = booking.guestLanguage?.language.slice(0, 2).toUpperCase();
  const facts = [
    phone ? <a key="phone" href={`tel:${phone}`} className="inline-flex min-h-8 items-center hover:underline">{phone}</a> : null,
    country ? <span key="country"><span className="sr-only">{t('booking.detail.guestCountry')} </span>{country}</span> : null,
    language ? <span key="language">{t('planner.drawer.guestLanguage', { language })}</span> : null,
  ].filter((fact) => fact !== null);
  if (!email && facts.length === 0) return null;
  return (
    <section className={CARD} aria-labelledby="planner-drawer-guest" data-testid="planner-drawer-guest">
      <h3 id="planner-drawer-guest" className={CARD_TITLE}>{t('planner.drawer.guestTitle')}</h3>
      {email ? (
        <a href={`mailto:${email}`} className="inline-flex min-h-8 min-w-0 items-center gap-2 break-all text-(--terra-800) hover:underline">
          <Mail aria-hidden="true" className="size-4 shrink-0 text-foreground" />{email}
        </a>
      ) : null}
      {facts.length > 0 ? (
        <p className="flex min-w-0 flex-wrap items-center gap-x-2">
          <Phone aria-hidden="true" className="size-4 shrink-0" />
          {facts.map((fact, index) => <Fragment key={fact.key}>{index > 0 ? <span aria-hidden="true">·</span> : null}{fact}</Fragment>)}
        </p>
      ) : null}
    </section>
  );
}
