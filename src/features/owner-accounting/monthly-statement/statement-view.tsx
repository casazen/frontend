import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, CircleDashed, House } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { ownerChannelLabel } from '@/features/owner-portal/owner-booking-channel';
import { formatStayDate } from '@/lib/stay-dates';
import type { OwnerMonthlyBooking, OwnerMonthlyLine, OwnerMonthlyProperty, OwnerMonthlyStatement } from '@/types/owner-monthly-statement.types';
import { currencyName } from '@/features/payments/receivables/receivables-model';
import { useOwnerFormat } from '../use-owner-format';
import {
  afterNetOf,
  bookingsNetOf,
  groupByCurrency,
  lineKindOf,
  linesIn,
  propertiesIn,
  propertyCode,
  transferStateOf,
  TRANSFER_TONE,
  byCurrency,
} from './monthly-statement-model';

export type StatementAudience = 'agency' | 'owner';

const SHORT_DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' };

function useStatementFormat() {
  const format = useOwnerFormat();
  return { ...format, day: (date: string) => formatStayDate(date, format.locale, SHORT_DAY) };
}

function CurrencyTag({ currency }: { currency: string }) {
  return <span className="rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground/75">{currency}</span>;
}

function LineList({ lines, testId }: { lines: readonly OwnerMonthlyLine[]; testId: string }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  return (
    <ul className="divide-y rounded-lg border" data-testid={testId}>
      {lines.map((line, index) => {
        const kind = lineKindOf(line.kind);
        const parts = [t(`ownerMonthly.lineKind.${kind}`), line.description, format.date(line.date)].filter(Boolean);
        return (
          <li key={`${line.date}-${line.kind}-${index}`} className="flex items-start justify-between gap-3 px-3 py-2 text-sm" data-testid="statement-line" data-kind={kind}>
            <div className="min-w-0">
              <p className="break-words">
                {parts.join(' · ')}
                {line.reference ? <span className="text-foreground/70"> ({line.reference})</span> : null}
              </p>
              {kind === 'Intervention' ? <p className="text-xs text-foreground/70" data-testid="statement-line-art15">{t('ownerMonthly.statement.interventionNote')}</p> : null}
            </div>
            <span className="shrink-0 font-medium tabular-nums">{format.money(line.amount, line.currency)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function BookingCards({ bookings }: { bookings: readonly OwnerMonthlyBooking[] }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  return (
    <ul className="divide-y rounded-lg border sm:hidden" data-testid="statement-bookings-cards">
      {bookings.map((booking) => {
        const money = (amount: number) => format.money(amount, booking.currency);
        return (
          <li key={`${booking.bookingRef}-${booking.currency}`} className="space-y-1 px-3 py-2 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words font-semibold">
                <span className="font-mono">{booking.bookingRef}</span> · {ownerChannelLabel(booking.channel, t)}
              </p>
              <span className="shrink-0 font-semibold tabular-nums">{money(booking.net)}</span>
            </div>
            <p className="text-foreground/75">{t('ownerMonthly.statement.stayDates', { from: format.day(booking.arrival), to: format.day(booking.departure), count: booking.nights })}</p>
            <p className="text-xs text-foreground/70">
              {t('ownerMonthly.statement.stayBreakdown', {
                gross: money(booking.stay),
                channel: money(booking.channelCommission),
                costs: money(booking.costs),
                agency: money(booking.agencyCommission),
              })}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function BookingTable({ property }: { property: OwnerMonthlyProperty }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  return (
    <div className="hidden overflow-x-auto rounded-lg border sm:block">
      <table className="w-full text-sm" data-testid="statement-bookings-table">
        <thead className="bg-muted/60 text-left text-xs font-semibold text-foreground/75">
          <tr>
            <th scope="col" className="px-3 py-2">{t('ownerMonthly.columns.code')}</th>
            <th scope="col" className="px-3 py-2">{t('ownerMonthly.columns.channel')}</th>
            <th scope="col" className="px-3 py-2">{t('ownerMonthly.columns.arrival')}</th>
            <th scope="col" className="px-3 py-2">{t('ownerMonthly.columns.departure')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.nights')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.gross')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.channelCommission')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.costs')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.agencyCommission')}</th>
            <th scope="col" className="px-3 py-2 text-right">{t('ownerMonthly.columns.net')}</th>
          </tr>
        </thead>
        <tbody>
          {property.bookings.map((booking) => (
            <tr key={`${booking.bookingRef}-${booking.currency}`} className="border-t">
              <th scope="row" className="px-3 py-2 text-left font-mono font-normal">{booking.bookingRef}</th>
              <td className="px-3 py-2">{ownerChannelLabel(booking.channel, t)}</td>
              <td className="px-3 py-2 whitespace-nowrap">{format.day(booking.arrival)}</td>
              <td className="px-3 py-2 whitespace-nowrap">{format.day(booking.departure)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{booking.nights}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(booking.stay, booking.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(booking.channelCommission, booking.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(booking.costs, booking.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(booking.agencyCommission, booking.currency)}</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">{format.money(booking.net, booking.currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {property.totals.map((total) => (
            <tr key={total.currency} className="border-t bg-muted/40 font-semibold" data-testid={`statement-stays-total-${total.currency}`}>
              <th scope="row" colSpan={5} className="px-3 py-2 text-left">{t('ownerMonthly.statement.staysTotal', { currency: total.currency })}</th>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(total.stay, total.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(total.channelCommission, total.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(total.costs, total.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(total.agencyCommission, total.currency)}</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{format.money(bookingsNetOf(property, total.currency), total.currency)}</td>
            </tr>
          ))}
        </tfoot>
      </table>
    </div>
  );
}

function PropertySection({ property }: { property: OwnerMonthlyProperty }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  const titleId = useId();
  const code = propertyCode(property);
  return (
    <section aria-labelledby={titleId} className="min-w-0 space-y-3 rounded-xl border bg-card p-4" data-testid={`statement-property-${property.propertyId}`}>
      <header className="flex flex-wrap items-center gap-2">
        <span className="cz-icon-tile shrink-0"><House aria-hidden="true" /></span>
        <h3 id={titleId} className="min-w-0 break-words text-base font-semibold">
          {property.shortCode ? <span className="me-2 font-mono">{property.shortCode}</span> : null}
          {property.name}
        </h3>
        {property.totals.map((total) => <CurrencyTag key={total.currency} currency={total.currency} />)}
        <p className="w-full text-sm text-foreground/75">
          {t('ownerMonthly.statement.propertySummary', { stays: property.bookings.length, count: property.nights.booked })}
        </p>
      </header>

      <h4 className="text-sm font-semibold">{t('ownerMonthly.statement.staysTitle')}</h4>
      {property.bookings.length === 0 ? (
        <p className="text-sm text-foreground/70">{t('ownerMonthly.statement.noStays')}</p>
      ) : (
        <>
          <BookingCards bookings={property.bookings} />
          <BookingTable property={property} />
        </>
      )}

      {property.expenses.length > 0 ? (
        <>
          <h4 className="text-sm font-semibold">{t('ownerMonthly.statement.expensesTitle')}</h4>
          <LineList lines={property.expenses} testId="statement-expenses" />
        </>
      ) : null}

      <dl className="space-y-1 border-t pt-3">
        {property.totals.map((total) => (
          <div key={total.currency} className="flex items-baseline justify-between gap-3 font-semibold">
            <dt>{t('ownerMonthly.statement.propertyNet', { code })}</dt>
            <dd className="tabular-nums" data-testid={`statement-property-net-${total.currency}`}>{format.money(total.ownerNet, total.currency)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AfterNetBlock({ statement, currency }: { statement: OwnerMonthlyStatement; currency: string }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  const after = afterNetOf(statement, currency);
  if (!after) return null;
  const money = (amount: number) => format.money(amount, currency);
  return (
    <div className="space-y-2 border-t pt-3" data-testid={`statement-after-net-${currency}`}>
      <p className="text-sm font-semibold">{t('ownerMonthly.statement.afterNet')}</p>
      <dl className="space-y-1 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt>{t('ownerMonthly.statement.withholding')}</dt>
          <dd className="tabular-nums" data-testid={`statement-withholding-${currency}`}>
            {after.withholding === 0 ? t('ownerMonthly.statement.withholdingNone') : money(-after.withholding)}
          </dd>
        </div>
        {after.transfers.map((transfer) => {
          const state = transferStateOf(transfer.state);
          return (
            <div key={transfer.payoutId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1" data-testid="statement-transfer">
              <dt className="flex flex-wrap items-center gap-2">
                {t('ownerMonthly.statement.transfer', { date: format.date(transfer.executionDate ?? transfer.paidOn) })}
                <StatusPill tone={TRANSFER_TONE[state]} icon={CircleDashed}>{t(`ownerMonthly.transferState.${state}`)}</StatusPill>
              </dt>
              <dd className="tabular-nums">{money(transfer.net)}</dd>
            </div>
          );
        })}
        {after.saldo !== null ? (
          <div className="flex items-baseline justify-between gap-3 border-t pt-2 text-base font-semibold">
            <dt>{t('ownerMonthly.statement.saldo')}</dt>
            <dd className="tabular-nums" data-testid={`statement-saldo-${currency}`}>{money(after.saldo)}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function CurrencyTotals({ statement, audience }: { statement: OwnerMonthlyStatement; audience: StatementAudience }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  const several = statement.totals.length > 1;
  const totals = [...statement.totals].sort((a, b) => byCurrency(a.currency, b.currency));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {totals.map((total) => {
        const properties = propertiesIn(statement, total.currency);
        const ownerLines = linesIn(statement.ownerLines, total.currency);
        return (
          <section key={total.currency} className="min-w-0 space-y-3 rounded-xl border bg-card p-4" data-testid={`statement-totals-${total.currency}`}>
            <header>
              <h3 className="text-base font-semibold">{t('ownerMonthly.statement.totalIn', { name: currencyName(total.currency, format.locale), currency: total.currency })}</h3>
              <p className="text-sm text-foreground/70">
                {t('ownerMonthly.statement.totalProperties', { count: properties.length })}
                {several ? ` · ${t('ownerMonthly.statement.neverSummed')}` : ''}
              </p>
            </header>
            <dl className="space-y-1 text-sm">
              {properties.map(({ property, ownerNet }) => (
                <div key={property.propertyId} className="flex items-baseline justify-between gap-3">
                  <dt className="min-w-0 break-words">{t('ownerMonthly.statement.propertyNetNamed', { code: propertyCode(property), name: property.name })}</dt>
                  <dd className="tabular-nums">{format.money(ownerNet, total.currency)}</dd>
                </div>
              ))}
              {ownerLines.length > 0 ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt>{t('ownerMonthly.statement.ownerLinesTotal')}</dt>
                  <dd className="tabular-nums">{format.money(total.adjustments, total.currency)}</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3 border-t pt-2 text-base font-semibold">
                <dt>{t('ownerMonthly.statement.netTotal')}</dt>
                <dd className="tabular-nums" data-testid={`statement-net-total-${total.currency}`}>{format.money(total.ownerNet, total.currency)}</dd>
              </div>
            </dl>
            <p className="text-xs text-foreground/70">{t('ownerMonthly.statement.netHint')}</p>
            <AfterNetBlock statement={statement} currency={total.currency} />
            {audience === 'agency' && !afterNetOf(statement, total.currency) ? (
              <p className="text-sm text-foreground/70" data-testid={`statement-no-transfers-${total.currency}`}>{t('ownerMonthly.statement.noTransfers')}</p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function OwnStays({ statement }: { statement: OwnerMonthlyStatement }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  if (statement.ownStays.length === 0) return null;
  return (
    <section className="space-y-2 rounded-xl border bg-card p-4" data-testid="statement-own-stays">
      <h3 className="flex items-center gap-2 text-base font-semibold"><CalendarCheck aria-hidden="true" className="size-4" />{t('ownerMonthly.statement.ownStaysTitle')}</h3>
      <p className="text-sm text-foreground/70">{t('ownerMonthly.statement.ownStaysHint')}</p>
      <ul className="divide-y rounded-lg border">
        {statement.ownStays.map((stay) => (
          <li key={stay.stayId} className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm">
            <span className="font-medium">{stay.propertyShortCode?.trim() || stay.propertyName}</span>
            <span className="text-foreground/75">{t('ownerMonthly.statement.stayDates', { from: format.day(stay.arrival), to: format.day(stay.departure), count: stay.nightsInPeriod })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StatementSummary({ statement, audience }: { statement: OwnerMonthlyStatement; audience: StatementAudience }) {
  const { t } = useTranslation();
  const format = useStatementFormat();
  const codes = statement.properties.map(propertyCode).join(', ');
  const occupancy = format.percent(Math.round(statement.nights.occupancy * 1000) / 10);
  return (
    <dl className="grid gap-3 rounded-xl border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-5" data-testid="statement-summary">
      {audience === 'agency' ? (
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.statement.owner')}</dt>
          <dd className="font-medium break-words">{statement.ownerName}</dd>
        </div>
      ) : null}
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.statement.month')}</dt>
        <dd className="font-medium capitalize">{format.month(statement.year, statement.month)}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.statement.properties')}</dt>
        <dd className="font-medium break-words">{codes || '—'}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.statement.status')}</dt>
        <dd>
          <StatusPill tone={statement.status === 'Final' ? 'success' : 'warning'} icon={CircleDashed} data-testid="statement-status">
            {t(`ownerMonthly.status.${statement.status === 'Final' ? 'Final' : 'Estimate'}`)}
          </StatusPill>
        </dd>
      </div>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.statement.nights')}</dt>
        <dd className="font-medium" data-testid="statement-nights">
          {t('ownerMonthly.statement.nightsBooked', { count: statement.nights.booked, available: statement.nights.available, occupancy })}
          {statement.nights.ownStays > 0 ? <span className="block text-xs font-normal text-foreground/70">{t('ownerMonthly.statement.nightsOwn', { count: statement.nights.ownStays })}</span> : null}
        </dd>
      </div>
    </dl>
  );
}

export function OwnerMonthlyStatementView({ statement, audience }: { statement: OwnerMonthlyStatement; audience: StatementAudience }) {
  const { t } = useTranslation();
  const ownerLineGroups = groupByCurrency(statement.ownerLines);
  return (
    <div className="space-y-4" data-testid="owner-monthly-statement" data-audience={audience}>
      <StatementSummary statement={statement} audience={audience} />
      {statement.properties.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-foreground/70" data-testid="statement-no-properties">{t('ownerMonthly.statement.noProperties')}</p>
      ) : (
        statement.properties.map((property) => <PropertySection key={property.propertyId} property={property} />)
      )}
      {ownerLineGroups.length > 0 ? (
        <section className="space-y-2 rounded-xl border bg-card p-4" data-testid="statement-owner-lines">
          <h3 className="text-base font-semibold">{t('ownerMonthly.statement.ownerLinesTitle')}</h3>
          <p className="text-sm text-foreground/70">{t('ownerMonthly.statement.ownerLinesHint')}</p>
          <LineList lines={statement.ownerLines} testId="statement-owner-lines-list" />
        </section>
      ) : null}
      <OwnStays statement={statement} />
      {statement.totals.length > 0 ? <CurrencyTotals statement={statement} audience={audience} /> : null}
    </div>
  );
}
