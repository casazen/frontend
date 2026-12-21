import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { getBookingSourceLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { formatStayDate, parseStayDate, todayInRome } from '@/lib/stay-dates';
import { useOwnerCalendar } from '@/queries/ownerPortal';
import type { OwnerPortalProperty } from '@/types';
import type { ReactNode } from 'react';
import { STRIP_KIND_CELL, STRIP_LEGEND, type StripKind } from './owner-dashboard-model';
import { calendarMonthOf, leadingBlanks, monthFigures, monthNights, shiftCalendarMonth } from './owner-property-model';
import { PortalLoading, PortalReadProblem, TOUCH } from './portal-parts';

/** «Notti occupate nel mese» and «I tuoi soggiorni» of the current month, worked out from the property's calendar: a calendar that cannot be read leaves the tiles out. */
export function PropertyMonthTiles({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const month = calendarMonthOf(todayInRome());
  const calendar = useOwnerCalendar(propertyId, month.from, month.end);
  if (!calendar.data) return null;
  const figures = monthFigures(month, calendar.data.ranges);
  return (
    <>
      <Tile label={t('ownerPortal.layout.property.occupiedNights')} value={figures.occupiedNights} testId="owner-property-occupied-nights" />
      <Tile label={t('ownerPortal.layout.property.ownerStays')} value={figures.ownerStays} testId="owner-property-owner-stays" />
    </>
  );
}

function Tile({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card p-4" data-testid={testId}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** Only dates, channel and state (board 147, note 2): the answer has no guest and no amount, and the table must not suggest one. */
export function RecentBookingsTable({ bookings }: { bookings: OwnerPortalProperty['recentBookings'] }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm" data-testid="owner-recent-bookings-table">
          <thead>
            <tr className="border-b text-start text-muted-foreground">
              <th scope="col" className="py-2 pe-3 text-start font-medium">{t('ownerPortal.layout.property.column.dates')}</th>
              <th scope="col" className="py-2 pe-3 text-start font-medium">{t('ownerPortal.layout.property.column.channel')}</th>
              <th scope="col" className="py-2 text-start font-medium">{t('ownerPortal.layout.property.column.status')}</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.bookingId} className="border-b last:border-0">
                <td className="py-3 pe-3 font-medium tabular-nums">
                  {formatStayDate(parseStayDate(booking.checkInDate), i18n.language)} – {formatStayDate(parseStayDate(booking.checkOutDate), i18n.language)}
                </td>
                <td className="py-3 pe-3">
                  <ChannelName name={getBookingSourceLabel(booking.channel, t)} brand={booking.channel} icon={CHANNEL_ICONS[channelOf(booking.channel)]} />
                </td>
                <td className="py-3"><StatusBadge kind="booking" status={booking.status} className="w-fit" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground" data-testid="owner-recent-bookings-privacy">{t('ownerPortal.layout.property.privacy')}</p>
    </div>
  );
}

const MONTH_WORD: Record<StripKind, string> = {
  available: 'ownerPortal.layout.calendar.kind.available',
  occupied: 'ownerPortal.layout.calendar.kind.occupied',
  blocked: 'ownerPortal.layout.calendar.kind.blocked',
  ownerStay: 'ownerPortal.layout.calendar.kind.ownerStay',
};

const MONTH_LETTER: Record<StripKind, string> = {
  available: 'ownerPortal.layout.calendar.letter.available',
  occupied: 'ownerPortal.layout.calendar.letter.occupied',
  blocked: 'ownerPortal.layout.calendar.letter.blocked',
  ownerStay: 'ownerPortal.layout.calendar.letter.ownerStay',
};

/** A month of the property drawn as a grid of the week (board 147, note 3, a proposal): each night carries its state in words, never only a colour. */
export function CalendarMonthGrid({ propertyId }: { propertyId: string }) {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState(() => calendarMonthOf(todayInRome()));
  const calendar = useOwnerCalendar(propertyId, month.from, month.end);
  const language = i18n.language;
  const title = formatStayDate(month.from, language, { month: 'long', year: 'numeric' });
  const nights = calendar.data ? monthNights(month, calendar.data.ranges) : [];
  const weekdays = Array.from({ length: 7 }, (_, index) => formatStayDate(`2024-01-0${index + 1}`, language, { weekday: 'short' }));
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4" data-testid="owner-calendar-month">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => setMonth(shiftCalendarMonth(month, -1))} aria-label={t('ownerPortal.layout.calendar.previousMonth')} data-testid="owner-calendar-month-previous">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h3 className="flex-1 text-center text-base font-semibold capitalize" aria-live="polite" data-testid="owner-calendar-month-title">{title}</h3>
        <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => setMonth(shiftCalendarMonth(month, 1))} aria-label={t('ownerPortal.layout.calendar.nextMonth')} data-testid="owner-calendar-month-next">
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={t('ownerPortal.layout.dashboard.strip.legend')}>
        {STRIP_LEGEND.map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('inline-grid size-5 place-items-center rounded border text-[0.6875rem] font-bold text-foreground', STRIP_KIND_CELL[kind])}>{t(MONTH_LETTER[kind])}</span>
            {t(MONTH_WORD[kind])}
          </li>
        ))}
      </ul>
      {calendar.isLoading ? (
        <PortalLoading label={t('ownerPortal.calendar.loading')} />
      ) : calendar.isError ? (
        <PortalReadProblem error={calendar.error} failedTitle={t('ownerPortal.calendar.error')} onRetry={() => void calendar.refetch()} testId="owner-calendar-month-error" />
      ) : (
        <div role="grid" aria-label={title} className="space-y-1">
          <div role="row" className="grid grid-cols-7 gap-1">
            {weekdays.map((day) => <span key={day} role="columnheader" className="text-center text-xs text-muted-foreground">{day}</span>)}
          </div>
          <div role="row" className="grid grid-cols-7 gap-1">
            {Array.from({ length: leadingBlanks(month.from) }, (_, index) => <span key={`blank-${index}`} role="gridcell" aria-hidden="true" />)}
            {nights.map((night) => (
              <span key={night.date} role="gridcell" className={cn('flex min-h-11 min-w-0 flex-col items-center justify-center rounded-md border px-0.5 py-1 text-center', night.kind ? STRIP_KIND_CELL[night.kind] : 'border-dashed')} data-kind={night.kind ?? 'none'} data-testid="owner-calendar-month-night">
                <span className="text-sm font-semibold tabular-nums">{formatStayDate(night.date, language, { day: 'numeric' })}</span>
                <span aria-hidden="true" className="text-xs font-bold md:hidden">{night.kind ? t(MONTH_LETTER[night.kind]) : ''}</span>
                <span aria-hidden="true" className="hidden text-[0.6875rem] leading-tight md:block">{night.kind ? t(MONTH_WORD[night.kind]) : ''}</span>
                <span className="sr-only">{night.kind ? t(MONTH_WORD[night.kind]) : t('ownerPortal.layout.dashboard.strip.unknown')}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** On the phone the stay request opens from the bottom (board 147·390), with the rule above the form as on the desktop. */
export function StayRequestSheet({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" className={TOUCH} data-testid="owner-stay-request-open">
          <Plus aria-hidden="true" className="size-4" />
          {t('ownerPortal.stays.sectionTitle')}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto p-4" data-testid="owner-stay-request-sheet">
        <SheetTitle>{t('ownerPortal.stays.sectionTitle')}</SheetTitle>
        <SheetDescription className="sr-only">{t('ownerPortal.layout.calendar.requestHint')}</SheetDescription>
        <div className="mt-4 space-y-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

