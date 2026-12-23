import { Fragment, useEffect, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronLeft, CircleCheck, Copy, Ellipsis, Euro, MessageSquare, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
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

interface BookingWorkspaceHeaderProps {
  booking: Booking;
  guestName: string;
  money?: BookingMoney;
  messagesTo?: string;
  onRecordPayment?: () => void;
  menu: PageHeaderMenuItem[];
  backTo?: { label: string; to: string };
  children?: ReactNode;
}

/**
 * Two lines of text instead of a page header and a hero: who and how much on the first, the booking as a sentence on the second.
 * The two actions used most stay in sight, fixed above the bottom bar on a phone; everything else is in «Altro», with the cancellation last and in red.
 */
export function BookingWorkspaceHeader({ booking, guestName, money, messagesTo, onRecordPayment, menu, backTo, children }: BookingWorkspaceHeaderProps) {
  const { t } = useTranslation();
  const back = backTo ?? { label: t('bookingWorkspace.back'), to: BOOKINGS_PATH };
  return (
    <header className="-mt-2 mb-2 min-w-0 space-y-3" data-testid="booking-workspace-header">
      <div className="min-w-0 space-y-1.5 max-md:rounded-lg max-md:border max-md:bg-card max-md:p-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            to={back.to}
            aria-label={back.label}
            className="-ms-2.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
            data-testid="booking-workspace-back"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Link>
          <Monogram name={guestName} className="size-9 rounded-full bg-primary-soft text-[0.8125rem] text-primary-text max-md:hidden" />
          <h1 className="min-w-0 break-words font-display text-2xl font-medium leading-tight tracking-tight text-[var(--ink-800)] max-md:flex-1 md:text-[1.75rem]">{guestName}</h1>
          <BookingAttendanceBadge booking={booking} testId="booking-detail-status" />
          <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:order-last max-md:w-full md:ms-auto md:gap-3">
            {money && <ToCollect money={money} />}
            <HeaderActions messagesTo={messagesTo} onRecordPayment={onRecordPayment} menu={menu} />
          </div>
        </div>
        <div className="md:ps-10"><BookingSentence booking={booking} /></div>
      </div>
      {children}
    </header>
  );
}

function HeaderActions({ messagesTo, onRecordPayment, menu }: Pick<BookingWorkspaceHeaderProps, 'messagesTo' | 'onRecordPayment' | 'menu'>) {
  const { t } = useTranslation();
  const bottomBar = useUiStore((state) => state.bottomBarVisible);
  const setMobilePrimaryVisible = useUiStore((state) => state.setMobilePrimaryVisible);
  useEffect(() => {
    setMobilePrimaryVisible(true);
    return () => setMobilePrimaryVisible(false);
  }, [setMobilePrimaryVisible]);
  const button = 'max-md:h-12 max-md:flex-1 max-md:px-2';
  return (
    <div
      data-testid="booking-workspace-actions"
      className="flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-(--actions-bottom) max-md:z-40 max-md:border-t max-md:bg-card max-md:px-4 max-md:py-2.5 md:gap-3"
      style={{ '--actions-bottom': bottomBar ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)' } as CSSProperties}
    >
      {messagesTo && (
        <Button asChild variant="outline" size="sm" className={button}>
          <Link to={messagesTo} data-testid="booking-workspace-message"><MessageSquare aria-hidden="true" className="size-4" />{t('bookingWorkspace.message')}</Link>
        </Button>
      )}
      {onRecordPayment && (
        <Button type="button" variant="outline" size="sm" className={button} onClick={onRecordPayment} data-testid="booking-workspace-record-payment">
          <Wallet aria-hidden="true" className="size-4" />{t('bookingWorkspace.recordPayment')}
        </Button>
      )}
      {menu.length > 0 && <MoreMenu items={menu} />}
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
    <span className="inline-flex min-h-9 max-w-full flex-wrap items-center gap-x-2 rounded-md border border-warning-border bg-warning-soft px-3 py-1 text-sm text-warning-foreground" data-testid="booking-workspace-money">
      <Euro aria-hidden="true" className="size-4 shrink-0" />
      <span>{t('bookingWorkspace.toCollect')} <strong className="text-[0.9375rem] font-bold tabular-nums text-foreground">{amount(money.toCollect)}</strong></span>
      <span className="text-xs font-medium">{t('bookingWorkspace.ofTotal', { total: amount(money.total) })}</span>
    </span>
  );
}

/** The booking read as a sentence: code, unit, dates and nights, guests, channel and its code (copyable). */
export function BookingSentence({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const thisYear = todayInRome().slice(0, 4);
  const checkIn = stayDateOf(booking.checkInDate);
  const checkOut = stayDateOf(booking.checkOutDate);
  const sameMonth = checkIn.slice(0, 7) === checkOut.slice(0, 7);
  const year = checkOut.startsWith(thisYear) ? {} : { year: 'numeric' as const };
  const from = formatStayDate(checkIn, i18n.language, sameMonth ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
  const to = formatStayDate(checkOut, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', ...year });
  const nights = bookingNights(booking);
  const channel = bookingOriginName(booking, t);
  const copy = async () => {
    if (!booking.externalCode) return;
    try {
      await navigator.clipboard.writeText(booking.externalCode);
      toast.success(t('bookingWorkspace.codeCopied'));
    } catch {
      toast.error(t('bookingWorkspace.copyFailed'));
    }
  };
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
    { key: 'dates', content: `${from} → ${to}${nights > 0 ? `, ${t('booking.list.nights', { count: nights })}` : ''}` },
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
        <Button type="button" variant="outline" size="sm" className="max-md:h-12 max-md:w-12 max-md:px-0" data-testid="booking-workspace-more">
          <span className="max-md:sr-only">{t('bookingWorkspace.more')}</span>
          <ChevronDown aria-hidden="true" className="size-4 max-md:hidden" />
          <Ellipsis aria-hidden="true" className="size-5 md:hidden" />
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
