import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeEuro, Calendar, ChevronDown, ChevronLeft, CircleCheck, Copy, Ellipsis, MessageSquare, Wallet, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { PhoneTitleBar } from '@/components/layout/phone-title-bar';
import { usePhoneTitleBar } from '@/components/layout/use-phone-title-bar';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { useUiStore } from '@/store/ui-store';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingAttendanceBadge } from '../components/booking-attendance-badge';
import { ChannelLogo } from '../components/channel-logo';
import { PropertyCode } from '@/features/properties/components/property-code';
import { bookingNights, stayDateOf } from '../lib/booking-price';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { bookingOriginName } from '../lib/ota-stay';

/** The one action a phone keeps in sight when the page asks for it; the others move into «…». */
export interface PhoneBarAction {
  label: string;
  icon?: LucideIcon;
  to?: string;
  onClick?: () => void;
  testId: string;
}

interface BookingWorkspaceHeaderProps {
  booking: Booking;
  guestName: string;
  money?: BookingMoney;
  messagesTo?: string;
  onRecordPayment?: () => void;
  menu: PageHeaderMenuItem[];
  backTo?: { label: string; to: string };
  /** On a phone the composer of the conversation takes the place of the fixed actions, which move into «…». */
  writing?: boolean;
  phoneAction?: PhoneBarAction;
  children?: ReactNode;
}

/**
 * Two lines of text instead of a page header and a hero: who and how much on the first, the booking as a sentence on the second.
 * The two actions used most stay in sight, fixed above the bottom bar on a phone; everything else is in «Altro», with the cancellation last and in red.
 */
export function BookingWorkspaceHeader({ booking, guestName, money, messagesTo, onRecordPayment, menu, backTo, writing = false, phoneAction, children }: BookingWorkspaceHeaderProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const bar = usePhoneTitleBar();
  const Name = bar ? 'p' : 'h1';
  const back = backTo ?? { label: t('bookingWorkspace.back'), to: BOOKINGS_PATH };
  const everyAction: PageHeaderMenuItem[] = [
    ...(messagesTo && !writing ? [{ label: t('bookingWorkspace.message'), icon: MessageSquare, to: messagesTo }] : []),
    ...(onRecordPayment ? [{ label: t('bookingWorkspace.recordPayment'), icon: Wallet, onClick: onRecordPayment }] : []),
    ...menu,
  ];
  return (
    <header className={cn('-mt-2 mb-2 min-w-0 space-y-3', bar && 'mt-0')} data-testid="booking-workspace-header">
      <div className="min-w-0 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:gap-y-1.5 max-md:rounded-lg max-md:border max-md:bg-card max-md:p-3.5 md:space-y-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 max-md:contents">
          {bar ? <PhoneTitleBar bar={bar} title={guestName} back={back} actions={everyAction.length > 0 ? <PhoneMoreMenu guestName={guestName} items={everyAction} inBar /> : null} /> : <Link
            to={back.to}
            aria-label={back.label}
            className="-ms-2.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
            data-testid="booking-workspace-back"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Link>}
          <Monogram name={guestName} className="size-9 rounded-full bg-primary-soft text-[0.8125rem] text-primary-text max-md:hidden" />
          <Name className="min-w-0 break-words font-display text-2xl font-medium leading-tight tracking-tight text-[var(--ink-800)] max-md:flex-1 md:text-[1.75rem]">{guestName}</Name>
          <BookingAttendanceBadge booking={booking} testId="booking-detail-status" className="rounded-full" />
          <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:order-last max-md:w-full md:ms-auto md:gap-3">
            {money && <ToCollect money={money} />}
            <HeaderActions guestName={guestName} messagesTo={messagesTo} onRecordPayment={onRecordPayment} menu={menu} phoneBar={!writing} phoneAction={phoneAction} />
            {phone && writing && !bar ? <span className="ms-auto"><PhoneMoreMenu guestName={guestName} items={everyAction} /></span> : null}
          </div>
        </div>
        <div className="max-md:hidden md:ps-10"><BookingSentence booking={booking} /></div>
        <BookingPhoneLines booking={booking} />
      </div>
      {children}
    </header>
  );
}

function HeaderActions({ guestName, messagesTo, onRecordPayment, menu, phoneBar, phoneAction }: Pick<BookingWorkspaceHeaderProps, 'guestName' | 'messagesTo' | 'onRecordPayment' | 'menu' | 'phoneAction'> & { phoneBar: boolean }) {
  const { t } = useTranslation();
  const bottomBar = useUiStore((state) => state.bottomBarVisible);
  const setMobilePrimaryVisible = useUiStore((state) => state.setMobilePrimaryVisible);
  useEffect(() => {
    setMobilePrimaryVisible(phoneBar);
    return () => setMobilePrimaryVisible(false);
  }, [setMobilePrimaryVisible, phoneBar]);
  const phone = useMediaQuery(PHONE_QUERY);
  const button = 'max-md:h-12 max-md:flex-1 max-md:px-2';
  const main = phone && phoneBar ? phoneAction : undefined;
  const MainIcon = main?.icon;
  const mainContent = main ? <>{MainIcon ? <MainIcon aria-hidden="true" className="size-4" /> : null}{main.label}</> : null;
  const behindMain: PageHeaderMenuItem[] = main ? [
    ...(messagesTo ? [{ label: t('bookingWorkspace.message'), icon: MessageSquare, to: messagesTo }] : []),
    ...(onRecordPayment && main.onClick !== onRecordPayment ? [{ label: t('bookingWorkspace.recordPayment'), icon: Wallet, onClick: onRecordPayment }] : []),
  ] : [];
  return (
    <div
      data-testid="booking-workspace-actions"
      className={cn('flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-(--actions-bottom) max-md:z-40 max-md:border-t max-md:bg-card max-md:px-4 max-md:py-2.5 md:gap-3', !phoneBar && 'max-md:hidden')}
      style={{ '--actions-bottom': bottomBar ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)' } as CSSProperties}
    >
      {main && (main.to
        ? <Button asChild className={button}><Link to={main.to} data-testid={main.testId}>{mainContent}</Link></Button>
        : <Button type="button" className={button} onClick={main.onClick} data-testid={main.testId}>{mainContent}</Button>)}
      {messagesTo && !main && (
        <Button asChild variant="outline" size="sm" className={button}>
          <Link to={messagesTo} data-testid="booking-workspace-message"><MessageSquare aria-hidden="true" className="size-4" />{t('bookingWorkspace.message')}</Link>
        </Button>
      )}
      {onRecordPayment && !main && (
        <Button type="button" variant="outline" size="sm" className={button} onClick={onRecordPayment} data-testid="booking-workspace-record-payment">
          <Wallet aria-hidden="true" className="size-4" />{t('bookingWorkspace.recordPayment')}
        </Button>
      )}
      {menu.length > 0 && (phone ? phoneBar && <PhoneMoreMenu guestName={guestName} items={[...behindMain, ...menu]} /> : <MoreMenu items={menu} />)}
    </div>
  );
}

function ToCollect({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  if (money.toCollect <= 0) {
    return (
      <span className="inline-flex min-h-9 items-center gap-2 rounded-md border border-success-border bg-success-soft px-3 text-sm text-success-foreground" data-testid="booking-workspace-money">
        <CircleCheck aria-hidden="true" className="size-4 shrink-0" />{t('bookingWorkspace.collectedAll', { total: amount(money.total) })}
      </span>
    );
  }
  return (
    <span className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-2 text-sm text-warning-foreground md:min-h-9 md:rounded-md md:border md:border-warning-border md:bg-warning-soft md:px-3 md:py-1" data-testid="booking-workspace-money">
      <span className="inline-flex items-center gap-1.5 max-md:rounded-full max-md:border max-md:border-warning-border max-md:bg-warning-soft max-md:px-2.5 max-md:py-0.5 max-md:text-[0.8125rem] max-md:font-semibold md:gap-2">
        <BadgeEuro aria-hidden="true" className="size-4 shrink-0" />
        <span>{t('bookingWorkspace.toCollect')} <strong className="font-bold tabular-nums md:text-[0.9375rem] md:text-foreground">{amount(money.toCollect)}</strong></span>
      </span>
      <span className="text-xs font-medium max-md:font-normal max-md:text-muted-foreground">{t('bookingWorkspace.ofTotal', { total: amount(money.total) })}</span>
    </span>
  );
}

function useCopyCode(code: string | null | undefined) {
  const { t } = useTranslation();
  return async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t('bookingWorkspace.codeCopied'));
    } catch {
      toast.error(t('bookingWorkspace.copyFailed'));
    }
  };
}

function useStayDates(booking: Booking): { dates: string; nights: string } {
  const { t, i18n } = useTranslation();
  const checkIn = stayDateOf(booking.checkInDate);
  const checkOut = stayDateOf(booking.checkOutDate);
  const sameMonth = checkIn.slice(0, 7) === checkOut.slice(0, 7);
  const year = checkOut.startsWith(todayInRome().slice(0, 4)) ? {} : { year: 'numeric' as const };
  const from = formatStayDate(checkIn, i18n.language, sameMonth ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
  const to = formatStayDate(checkOut, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', ...year });
  const nights = bookingNights(booking);
  return { dates: `${from} → ${to}`, nights: nights > 0 ? t('booking.list.nights', { count: nights }) : '' };
}

/** The same facts on a phone, one per line, with the code of the channel and a button wide enough for a thumb. */
function BookingPhoneLines({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const copy = useCopyCode(booking.externalCode);
  const { dates, nights } = useStayDates(booking);
  const channel = bookingOriginName(booking, t);
  return (
    <div className="w-full space-y-1.5 text-[0.8125rem] text-[var(--stone-800)] md:hidden" data-testid="booking-workspace-phone-lines">
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {booking.bookingCode && <span className="font-mono text-foreground">{booking.bookingCode}</span>}
        <PropertyCode code={booking.propertyShortCode} />
        {hasPermission('short-rent', 'property.read')
          ? <Link to={`/app/short-rent/properties/${booking.propertyId}`} className="min-w-0 break-words text-foreground">{booking.propertyName}</Link>
          : <span className="min-w-0 break-words text-foreground">{booking.propertyName}</span>}
        <span>· {t('booking.list.guestCount', { count: booking.numberOfGuests })}</span>
      </p>
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <Calendar aria-hidden="true" className="size-4 shrink-0" />
        <span>{[dates, nights].filter(Boolean).join(' · ')}</span>
        {channel && <ChannelLogo brand={booking.source} origin={booking.origin} label={channel} variant="chip" className="h-5 w-12" fallback={<span>{channel}</span>} />}
      </p>
      {booking.externalCode && (
        <p className="flex min-w-0 flex-wrap items-center gap-x-3">
          <span>{t('booking.detailPage.channelCode')} <span className="font-mono text-foreground">{booking.externalCode}</span></span>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => void copy()} aria-label={t('bookingWorkspace.copyCode', { code: booking.externalCode })}>
            <Copy aria-hidden="true" className="size-3.5" />{t('bookingWorkspace.copy')}
          </Button>
        </p>
      )}
    </div>
  );
}

/** The booking read as a sentence: code, unit, dates and nights, guests, channel and its code (copyable). */
export function BookingSentence({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const { dates, nights } = useStayDates(booking);
  const channel = bookingOriginName(booking, t);
  const copy = useCopyCode(booking.externalCode);
  const parts: { key: string; content: ReactNode }[] = [
    ...(booking.bookingCode ? [{ key: 'code', content: <span className="font-mono text-foreground">{booking.bookingCode}</span> }] : []),
    ...(booking.propertyShortCode || booking.propertyName ? [{
      key: 'property',
      content: (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <PropertyCode code={booking.propertyShortCode} />{' '}
          {canReadProperty
            ? <Link to={`/app/short-rent/properties/${booking.propertyId}`} className="min-w-0 break-words rounded-sm text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-ring">{booking.propertyName}</Link>
            : <span className="min-w-0 break-words">{booking.propertyName}</span>}
        </span>
      ),
    }] : []),
    { key: 'dates', content: [dates, nights].filter(Boolean).join(', ') },
    { key: 'guests', content: t('booking.list.guestCount', { count: booking.numberOfGuests }) },
    ...(channel ? [{
      key: 'channel',
      content: (
        <span className="inline-flex items-center gap-1.5">
          <ChannelLogo brand={booking.source} origin={booking.origin} label={channel} variant="chip" className="h-5 w-12" fallback={<span>{channel}</span>} />
          {booking.externalCode && (
            <>
              <span className="font-mono text-foreground">{booking.externalCode}</span>
              <Button type="button" variant="ghost" size="icon" className="size-7 v2:size-7" onClick={() => void copy()} aria-label={t('bookingWorkspace.copyCode', { code: booking.externalCode })}>
                <Copy aria-hidden="true" className="size-3.5" />
              </Button>
            </>
          )}
        </span>
      ),
    }] : []),
  ];
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-[var(--stone-800)]" data-testid="booking-workspace-sentence">
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 && <span aria-hidden="true" className="text-[var(--stone-400)]">·</span>}
          <span className="min-w-0">{part.content}</span>
        </Fragment>
      ))}
    </p>
  );
}

function MoreMenu({ items }: { items: PageHeaderMenuItem[] }) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" data-testid="booking-workspace-more">
          {t('bookingWorkspace.more')}
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {items.map((item, index) => {
          if ('separator' in item) return <DropdownMenuSeparator key={`separator-${index}`} />;
          const Icon = item.icon;
          const className = cn('min-h-11 gap-2 px-3', item.danger && 'text-destructive focus:text-destructive');
          const content = <>{Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}{item.label}</>;
          return item.to ? (
            <DropdownMenuItem key={item.label} asChild className={className}>
              <Link to={item.to} data-testid={item.testId}>{content}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={item.label} className={className} disabled={item.disabled} data-testid={item.testId} onSelect={() => item.onClick?.()}>
              {content}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** On a phone the other actions open from the bottom, one per row, with the cancellation last. */
function PhoneMoreMenu({ guestName, items, inBar = false }: { guestName: string; items: PageHeaderMenuItem[]; inBar?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const row = 'flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-start text-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50';
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant={inBar ? 'ghost' : 'outline'} size="sm" className={inBar ? 'size-11 px-0' : 'h-12 w-12 px-0'} aria-label={inBar ? t('bookingWorkspace.moreOf', { name: guestName }) : t('bookingWorkspace.more')} data-testid={inBar ? 'booking-workspace-bar-more' : 'booking-workspace-more'}>
          <Ellipsis aria-hidden="true" className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom">
        <SheetTitle className="border-b px-4 pb-3 pe-14 text-xs uppercase tracking-wide text-foreground/70">{t('bookingWorkspace.moreOf', { name: guestName })}</SheetTitle>
        <SheetDescription className="sr-only">{t('bookingWorkspace.more')}</SheetDescription>
        <div className="min-h-0 overflow-y-auto p-4">
          <ul className="divide-y divide-[var(--stone-100)] overflow-hidden rounded-lg border bg-card">
            {items.map((item) => {
              if ('separator' in item) return null;
              const Icon = item.icon;
              const content = (
                <>
                  {Icon ? (
                    <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md', item.danger ? 'bg-danger-soft text-danger-foreground' : 'bg-primary-soft text-primary-text')}>
                      <Icon className="size-4" />
                    </span>
                  ) : null}
                  <span className={cn('min-w-0 break-words', item.danger && 'text-danger-foreground')}>{item.label}</span>
                </>
              );
              return (
                <li key={item.label}>
                  {item.to ? (
                    <Link to={item.to} className={row} data-testid={item.testId} onClick={() => setOpen(false)}>{content}</Link>
                  ) : (
                    <button type="button" className={row} disabled={item.disabled} data-testid={item.testId} onClick={() => { setOpen(false); item.onClick?.(); }}>{content}</button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="border-t p-4 py-2.5">
          <SheetClose asChild><Button type="button" variant="outline" className="h-12 w-full">{t('shared.close')}</Button></SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
