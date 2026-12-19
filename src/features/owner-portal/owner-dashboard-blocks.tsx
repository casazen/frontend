import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BedDouble, CalendarDays, ReceiptText } from 'lucide-react';
import { Select } from '@/components/ui/select';
import { addDays, formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useOwnerBookings, useOwnerCalendar, useOwnerStatements, useOwnerStays } from '@/queries/ownerPortal';
import type { OwnerPortalProperty } from '@/types';
import { NetStatus } from './owner-booking-parts';
import { ownerChannelLabel } from './owner-booking-channel';
import { latestStatements, stripDays, upcomingStays, type StripKind } from './owner-dashboard-model';
import { currentData } from './owner-portal-model';
import { formatMoney, periodLabel } from './owner-statement-model';
import { ownerPortalPaths } from './paths';
import { PortalLoading, PortalReadProblem, StatusPill } from './portal-parts';

const CARD = 'min-w-0 rounded-2xl border bg-card';
const CARD_HEAD = 'flex flex-wrap items-center gap-3 border-b px-4 py-3';
const DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

/**
 * The last statement of the owner with its net per currency and the transfers already made (board 41, note 2). The forecast of the next transfer needs an answer the
 * API does not give yet, so that card is not drawn.
 */
export function LastStatementCard({ statementsName }: { statementsName: string }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const latest = latestStatements(currentData(useOwnerStatements()) ?? []);
  if (latest.length === 0) return null;

  const first = latest[0];
  const slips = latest.flatMap((statement) => statement.payoutSlips ?? []);
  return (
    <section className={CARD} aria-labelledby="owner-home-last-statement" data-testid="owner-home-last-statement">
      <div className={CARD_HEAD}>
        <span className="cz-icon-tile shrink-0 bg-[var(--resident-tint)] text-[var(--resident-active)]"><ReceiptText aria-hidden="true" /></span>
        <h2 id="owner-home-last-statement" className="min-w-0 flex-1 text-base font-semibold">
          {t('ownerPortal.layout.dashboard.lastStatement', { period: periodLabel(first.year, first.month, language) })}
        </h2>
        <StatusPill tone="info">{t('ownerPortal.accounting.status.published')}</StatusPill>
      </div>
      <div className="space-y-3 p-4">
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
          {latest.map((statement) => (
            <div key={statement.statementId} className="contents">
              <dt className="text-muted-foreground">
                {t('ownerPortal.layout.dashboard.netIn', { currency: statement.currency })}
                {latest.length > 1 && statement.agencyName ? ` · ${statement.agencyName}` : ''}
              </dt>
              <dd className="text-end font-semibold tabular-nums" data-testid="owner-home-last-net">{formatMoney(statement.totals.net, statement.currency, language)}</dd>
            </div>
          ))}
          {slips.map((slip) => (
            <div key={slip.payoutId} className="contents">
              <dt className="text-muted-foreground">{t('ownerPortal.layout.dashboard.transfer', { date: formatStayDate(slip.paidOn, language, DATE) })}</dt>
              <dd className="text-end tabular-nums" data-testid="owner-home-last-transfer">{formatMoney(slip.netAmount, slip.currency, language)}</dd>
            </div>
          ))}
        </dl>
        {latest.length === 1 ? (
          <Link to={ownerPortalPaths.statement(first.statementId)} className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline" data-testid="owner-home-latest-statement">
            {t('ownerPortal.accounting.open')}
          </Link>
        ) : (
          <Link to={ownerPortalPaths.accounting} className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline" data-testid="owner-home-latest-statement">
            {statementsName}
          </Link>
        )}
      </div>
    </section>
  );
}

const LETTER_KEY: Record<StripKind, string> = {
  available: 'ownerPortal.layout.dashboard.strip.letter.available',
  occupied: 'ownerPortal.layout.dashboard.strip.letter.occupied',
  blocked: 'ownerPortal.layout.dashboard.strip.letter.blocked',
  ownerStay: 'ownerPortal.layout.dashboard.strip.letter.ownerStay',
};

const KIND_CELL: Record<StripKind, string> = {
  available: 'bg-card',
  occupied: 'bg-muted',
  blocked: 'bg-[color:var(--color-warning-soft,#fef4e2)]',
  ownerStay: 'bg-[var(--resident-tint)]',
};

const LEGEND: readonly StripKind[] = ['occupied', 'ownerStay', 'blocked', 'available'];

/** The next 14 nights of one property, each with its state written out (board 41, note 4): the state is never told by colour alone. */
export function FourteenDayStrip({ properties }: { properties: readonly OwnerPortalProperty[] }) {
  const { t, i18n } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(null);
  const today = todayInRome();
  const property = properties.find((item) => item.propertyId === chosen) ?? properties[0];
  const calendar = useOwnerCalendar(property?.propertyId, today, addDays(today, 14));
  if (!property) return null;

  const language = i18n.language;
  const days = calendar.data ? stripDays(today, calendar.data.ranges) : [];
  return (
    <section className={CARD} aria-labelledby="owner-home-strip" data-testid="owner-home-strip">
      <div className={CARD_HEAD}>
        <span className="cz-icon-tile shrink-0 bg-[var(--resident-tint)] text-[var(--resident-active)]"><CalendarDays aria-hidden="true" /></span>
        <h2 id="owner-home-strip" className="min-w-0 flex-1 text-base font-semibold">{t('ownerPortal.layout.dashboard.strip.title', { property: property.propertyName })}</h2>
        {properties.length > 1 ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">{t('ownerPortal.calendar.property')}</span>
            <Select value={property.propertyId} className="min-h-11" onChange={(event) => setChosen(event.target.value)} data-testid="owner-home-strip-property">
              {properties.map((item) => <option key={item.propertyId} value={item.propertyId}>{item.propertyName}</option>)}
            </Select>
          </label>
        ) : null}
      </div>
      <div className="space-y-3 p-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={t('ownerPortal.layout.dashboard.strip.legend')}>
          {LEGEND.map((kind) => (
            <li key={kind} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={cn('inline-grid size-5 place-items-center rounded border text-[0.6875rem] font-bold text-foreground', KIND_CELL[kind])}>{t(LETTER_KEY[kind])}</span>
              {t(`ownerPortal.layout.dashboard.strip.kind.${kind}`)}
            </li>
          ))}
        </ul>
        {calendar.isLoading ? (
          <PortalLoading label={t('ownerPortal.calendar.loading')} />
        ) : calendar.isError ? (
          <PortalReadProblem error={calendar.error} failedTitle={t('ownerPortal.calendar.error')} onRetry={() => void calendar.refetch()} testId="owner-home-strip-error" />
        ) : (
          <ol className="grid grid-cols-7 gap-1 md:grid-cols-14" aria-label={t('ownerPortal.layout.dashboard.strip.title', { property: property.propertyName })}>
            {days.map((day) => (
              <li key={day.date} className={cn('flex min-w-0 flex-col items-center gap-0.5 rounded-md border px-0.5 py-1.5 text-center', day.kind ? KIND_CELL[day.kind] : 'border-dashed')} data-kind={day.kind ?? 'none'} data-testid="owner-home-strip-day">
                <span className="text-[0.6875rem] text-muted-foreground">{formatStayDate(day.date, language, { weekday: 'short' })}</span>
                <span className="text-sm font-semibold tabular-nums">{formatStayDate(day.date, language, { day: 'numeric' })}</span>
                <span aria-hidden="true" className="text-xs font-bold lg:hidden">{day.kind ? t(LETTER_KEY[day.kind]) : ''}</span>
                <span aria-hidden="true" className="hidden text-[0.6875rem] leading-tight lg:block">{day.kind ? t(`ownerPortal.layout.dashboard.strip.kind.${day.kind}`) : ''}</span>
                <span className="sr-only">{day.kind ? t(`ownerPortal.layout.dashboard.strip.kind.${day.kind}`) : t('ownerPortal.layout.dashboard.strip.unknown')}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const SHORT: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric' };
const SHORT_MONTH: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };

/**
 * The stays of the next 30 days with the net in its state (board 41, note 5): the bookings with their code and channel and the owner's own stays without amounts. No guest is
 * read or shown: neither answer has one.
 */
export function UpcomingStays() {
  const { t, i18n } = useTranslation();
  const today = todayInRome();
  const bookings = useOwnerBookings({ from: today, to: addDays(today, 30), countBy: 'arrival' });
  const stays = useOwnerStays();
  const language = i18n.language;

  const rows = upcomingStays(currentData(bookings)?.currencies ?? [], currentData(stays) ?? [], today, addDays(today, 30)).slice(0, 5);
  const dates = (from: string, to: string) => `${formatStayDate(from, language, SHORT)} → ${formatStayDate(to, language, SHORT_MONTH)}`;

  return (
    <section className={CARD} aria-labelledby="owner-home-upcoming" data-testid="owner-home-upcoming">
      <div className={CARD_HEAD}>
        <span className="cz-icon-tile shrink-0 bg-[var(--resident-tint)] text-[var(--resident-active)]"><BedDouble aria-hidden="true" /></span>
        <h2 id="owner-home-upcoming" className="min-w-0 flex-1 text-base font-semibold">{t('ownerPortal.layout.dashboard.upcoming.title')}</h2>
        <Link to={ownerPortalPaths.bookings} className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline" data-testid="owner-home-upcoming-all">
          {t('ownerPortal.layout.dashboard.upcoming.seeAll')}
        </Link>
      </div>
      <div className="p-4">
        {bookings.isError && !bookings.data ? (
          <PortalReadProblem error={bookings.error} failedTitle={t('ownerPortal.layout.dashboard.upcoming.error')} onRetry={() => void bookings.refetch()} testId="owner-home-upcoming-error" />
        ) : !bookings.data ? (
          <PortalLoading />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="owner-home-upcoming-empty">{t('ownerPortal.layout.dashboard.upcoming.empty')}</p>
        ) : (
          <ul className="divide-y" data-testid="owner-home-upcoming-rows">
            {rows.map((row) => (
              <li key={row.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm" data-testid="owner-home-upcoming-row" data-own={row.own || undefined}>
                <div className="min-w-0">
                  <p className="font-medium">
                    <span className="me-2 font-mono text-xs text-muted-foreground" title={row.propertyName}>{row.propertyCode}</span>
                    {dates(row.arrival, row.departure)} · {t('ownerPortal.calendar.nights', { count: row.nights })}
                  </p>
                  <p className="text-muted-foreground">{row.own ? '—' : ownerChannelLabel(row.channel, t)}</p>
                </div>
                {row.own ? (
                  <StatusPill tone="neutral">{t('ownerPortal.layout.dashboard.strip.kind.ownerStay')}</StatusPill>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{formatMoney(row.net, row.currency, language)}</span>
                    <NetStatus status={row.status} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
