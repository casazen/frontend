import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronDown, Copy, HandCoins, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingAttendanceBadge } from '../components/booking-attendance-badge';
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
 * The two actions used most stay in sight; everything else is in «Altro», with the cancellation last and in red.
 */
export function BookingWorkspaceHeader({ booking, guestName, money, messagesTo, onRecordPayment, menu, backTo, children }: BookingWorkspaceHeaderProps) {
  const { t } = useTranslation();
  const back = backTo ?? { label: t('bookingWorkspace.back'), to: BOOKINGS_PATH };
  return (
    <header className="min-w-0 space-y-2 border-b pb-3" data-testid="booking-workspace-header">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          to={back.to}
          aria-label={back.label}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-testid="booking-workspace-back"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        <Monogram name={guestName} className="size-9 shrink-0 rounded-full max-sm:hidden" />
        <h1 className="min-w-0 break-words font-display text-xl font-semibold leading-tight sm:text-2xl">{guestName}</h1>
        <BookingAttendanceBadge booking={booking} testId="booking-detail-status" />
        {money && <ToCollect money={money} />}
        <div className="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
          {messagesTo && (
            <Button asChild variant="outline" className="min-h-11 max-sm:flex-1">
              <Link to={messagesTo} data-testid="booking-workspace-message"><MessageSquare aria-hidden="true" />{t('bookingWorkspace.message')}</Link>
            </Button>
          )}
          {onRecordPayment && (
            <Button type="button" className="min-h-11 max-sm:flex-1" onClick={onRecordPayment} data-testid="booking-workspace-record-payment">
              <HandCoins aria-hidden="true" />{t('bookingWorkspace.recordPayment')}
            </Button>
          )}
          {menu.length > 0 && <MoreMenu items={menu} />}
        </div>
      </div>
      <BookingSentence booking={booking} />
      {children}
    </header>
  );
}

function ToCollect({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  if (money.toCollect <= 0) {
    return <span className="text-sm text-muted-foreground" data-testid="booking-workspace-money">{t('bookingWorkspace.collectedAll', { total: amount(money.total) })}</span>;
  }
  return (
    <span className="text-sm" data-testid="booking-workspace-money">
      {t('bookingWorkspace.toCollect')} <strong className="font-semibold tabular-nums text-warning-foreground">{amount(money.toCollect)}</strong>{' '}
      <span className="text-muted-foreground">{t('bookingWorkspace.ofTotal', { total: amount(money.total) })}</span>
    </span>
  );
}

/** The booking read as a sentence: code, unit, dates and nights, guests, channel and its code (copyable). */
export function BookingSentence({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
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
  const parts = [
    booking.bookingCode,
    [booking.propertyShortCode, booking.propertyName].filter(Boolean).join(' '),
    `${from} → ${to}${nights > 0 ? `, ${t('booking.list.nights', { count: nights })}` : ''}`,
    t('booking.list.guestCount', { count: booking.numberOfGuests }),
  ].filter(Boolean);
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-1 text-sm text-muted-foreground" data-testid="booking-workspace-sentence">
      <span className="break-words">{parts.join(' · ')}</span>
      {channel && (
        <span className="inline-flex items-center gap-1">
          · {channel}
          {booking.externalCode && (
            <>
              <span className="font-mono text-foreground">{booking.externalCode}</span>
              <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => void copy()} aria-label={t('bookingWorkspace.copyCode', { code: booking.externalCode })}>
                <Copy aria-hidden="true" className="size-3.5" />
              </Button>
            </>
          )}
        </span>
      )}
    </p>
  );
}

function MoreMenu({ items }: { items: PageHeaderMenuItem[] }) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11" data-testid="booking-workspace-more">
          {t('bookingWorkspace.more')}
          <ChevronDown aria-hidden="true" />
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
