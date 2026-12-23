import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarClock, CircleDashed, Inbox } from 'lucide-react';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { FilterPill, FilterRow, FiltersMenu } from '@/components/shared/filter-row';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { currencyName } from '@/features/payments/receivables/receivables-model';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useOwnerPayoutSchedule } from '@/queries/use-owner-monthly-statement';
import type { OwnerPayoutScheduleRow, OwnerPayoutScheduleTotals } from '@/types/owner-monthly-statement.types';
import { OWNER_TRANSFER_STATES } from '@/types/owner-monthly-statement.types';
import { OwnerAccountingError } from '../components/owner-accounting-error';
import { parsePeriod, periodParam, shortId, type Period } from '../owner-accounting-model';
import { useOwnerFormat } from '../use-owner-format';
import {
  closeOwnerPath,
  groupByCurrency,
  hasProblem,
  monthRange,
  nextPayout,
  SCHEDULE_INVALID,
  scheduleStateFilterOf,
  sumOf,
  transferStateOf,
  TRANSFER_TONE,
  WIRE_TRANSFERS_PATH,
  byCurrency,
} from './monthly-statement-model';
import { MonthSwitcher, OwnerFilter } from './statement-controls';

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' };

export function PayoutSchedulePage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="payout-schedule-page" title={t('ownerMonthly.payouts.title')} description={t('ownerMonthly.payouts.description')} loadingLabel={t('ownerMonthly.payouts.loading')}>
      <PayoutScheduleBody />
    </AgencyFinanceGate>
  );
}

function currentPeriod(today: string): Period {
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

function StateLabel({ row }: { row: OwnerPayoutScheduleRow }) {
  const { t } = useTranslation();
  const state = transferStateOf(row.state);
  return <StatusPill tone={TRANSFER_TONE[state]} icon={CircleDashed} data-testid="payout-state">{t(`ownerMonthly.transferState.${state}`)}</StatusPill>;
}

function PayoutTable({ currency, rows, title, testId }: { currency: string; rows: OwnerPayoutScheduleRow[]; title: string; testId: string }) {
  const { t } = useTranslation();
  const format = useOwnerFormat();
  const { pathOf } = useMovedPagePath();
  const titleId = useId();
  const money = (amount: number) => format.money(amount, currency);
  const day = (date: string) => formatStayDate(date, format.locale, DAY);
  const ownerName = (row: OwnerPayoutScheduleRow) => row.ownerName || t('ownerAccounting.owner.unnamed', { id: shortId(row.ownerId) });
  const statementOf = (row: OwnerPayoutScheduleRow) => {
    const month = format.month(row.statementYear, row.statementMonth);
    return row.slipNumber !== null ? t('ownerMonthly.payouts.slip', { number: row.slipNumber, month }) : month;
  };
  const open = (row: OwnerPayoutScheduleRow) => (
    <Button asChild size="sm" variant="outline" className="min-h-11 sm:min-h-9">
      <Link to={pathOf(closeOwnerPath(row.ownerId, row.statementYear, row.statementMonth))} aria-label={t('ownerMonthly.payouts.openFor', { name: ownerName(row) })}>
        {t('ownerMonthly.payouts.open')}
      </Link>
    </Button>
  );
  const total = sumOf(rows.map((row) => row.net));

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border bg-card" data-testid={`${testId}-${currency}`}>
      <header className="flex flex-wrap items-baseline gap-x-3 border-b px-4 py-3">
        <h3 id={titleId} className="text-base font-semibold">{title}</h3>
        <p className="text-sm text-foreground/70">{t('ownerMonthly.payouts.count', { count: rows.length })}</p>
      </header>
      <ul className="divide-y sm:hidden" data-testid={`${testId}-${currency}-list`}>
        {rows.map((row) => (
          <li key={row.payoutId} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold break-words">{ownerName(row)}</p>
                <p className="text-sm text-foreground/75">{[day(row.date), statementOf(row)].join(' · ')}</p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{money(row.net)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StateLabel row={row} />
              {open(row)}
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm" data-testid={`${testId}-${currency}-table`}>
          <thead className="bg-muted/60 text-left text-xs font-semibold text-foreground/75">
            <tr>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.payouts.columns.owner')}</th>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.payouts.columns.statement')}</th>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.payouts.columns.date')}</th>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.payouts.columns.state')}</th>
              <th scope="col" className="px-4 py-2 text-right">{t('ownerMonthly.payouts.columns.withholding')}</th>
              <th scope="col" className="px-4 py-2 text-right">{t('ownerMonthly.payouts.columns.amount')}</th>
              <th scope="col" className="px-4 py-2"><span className="sr-only">{t('ownerMonthly.payouts.columns.actions')}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.payoutId} className="border-t" data-testid={`payout-row-${row.payoutId}`}>
                <th scope="row" className="px-4 py-2 text-left font-semibold">{ownerName(row)}</th>
                <td className="px-4 py-2">{statementOf(row)}</td>
                <td className="px-4 py-2 whitespace-nowrap">{day(row.date)}</td>
                <td className="px-4 py-2"><StateLabel row={row} /></td>
                <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">{row.withholding === 0 ? '—' : money(-Math.abs(row.withholding))}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums whitespace-nowrap">{money(row.net)}</td>
                <td className="px-4 py-2">{open(row)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t bg-muted/40 font-semibold">
              <th scope="row" colSpan={5} className="px-4 py-2 text-left">{t('ownerMonthly.payouts.total', { currency })}</th>
              <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap" data-testid={`${testId}-${currency}-total`}>{money(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="border-t px-4 py-2 text-sm font-semibold sm:hidden">{t('ownerMonthly.payouts.totalLine', { currency, amount: money(total) })}</p>
    </section>
  );
}

function Cards({ totals, rows, monthName }: { totals: OwnerPayoutScheduleTotals[]; rows: OwnerPayoutScheduleRow[]; monthName: string }) {
  const { t } = useTranslation();
  const format = useOwnerFormat();
  const next = nextPayout(rows);
  const sorted = [...totals].sort((a, b) => byCurrency(a.currency, b.currency));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="payout-cards">
      {sorted.map((total) => (
        <div key={total.currency} className="rounded-xl border bg-card p-4" data-testid={`payout-card-${total.currency}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.payouts.toPay', { month: monthName, currency: total.currency })}</p>
          <p className="text-xl font-semibold tabular-nums">{format.money(total.upcoming, total.currency)}</p>
          <p className="text-sm text-foreground/70">
            {t('ownerMonthly.payouts.upcomingCount', { count: total.upcomingCount })}
            {total.pastCount > 0 ? ` · ${t('ownerMonthly.payouts.pastAmount', { amount: format.money(total.past, total.currency) })}` : ''}
          </p>
        </div>
      ))}
      {next ? (
        <div className="rounded-xl border bg-card p-4" data-testid="payout-next">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.payouts.next')}</p>
          <p className="text-xl font-semibold">{formatStayDate(next.date, format.locale, DAY)}</p>
          <p className="text-sm text-foreground/70 break-words">{next.owners.join(', ')}</p>
        </div>
      ) : null}
    </div>
  );
}

function PayoutScheduleBody() {
  const { t } = useTranslation();
  const format = useOwnerFormat();
  const { pathOf } = useMovedPagePath();
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get('period'), currentPeriod(todayInRome()));
  const ownerId = params.get('owner') ?? '';
  const state = scheduleStateFilterOf(params.get('state'));
  const range = monthRange(period);
  const schedule = useOwnerPayoutSchedule({ ...range, ...(ownerId ? { ownerId } : {}) });
  const monthName = format.month(period.year, period.month);

  const update = (next: { period?: Period; owner?: string; state?: string }) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      copy.set('period', periodParam(next.period ?? period));
      for (const [key, value] of [['owner', next.owner ?? ownerId], ['state', next.state ?? state]] as const) {
        if (value && value !== 'all') copy.set(key, value);
        else copy.delete(key);
      }
      return copy;
    }, { replace: true });
  const filtered = ownerId !== '' || state !== 'all';
  const clear = () => setParams({ period: periodParam(period) }, { replace: true });

  const data = schedule.data;
  const rows = (data?.rows ?? []).filter((row) => state === 'all' || transferStateOf(row.state) === state);
  const upcoming = groupByCurrency(rows.filter((row) => row.upcoming));
  const past = groupByCurrency(rows.filter((row) => !row.upcoming));

  let content;
  if (schedule.isPending) {
    content = <SkeletonCard lines={4} label={t('ownerMonthly.payouts.loading')} />;
  } else if (schedule.isError && hasProblem(schedule.error, SCHEDULE_INVALID)) {
    content = <Alert variant="danger" role="alert" data-testid="payout-schedule-invalid">{t('apiErrors.codes.ownerPayoutScheduleInvalid')}</Alert>;
  } else if (schedule.isError || !data) {
    content = <OwnerAccountingError error={schedule.error} title={t('ownerMonthly.payouts.loadError')} onRetry={() => void schedule.refetch()} />;
  } else if (rows.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-4 py-8 text-center" data-testid={filtered ? 'payout-schedule-no-match' : 'payout-schedule-empty'}>
        <Inbox aria-hidden="true" className="size-8 text-foreground/60" />
        <p className="font-semibold">{filtered ? t('ownerMonthly.payouts.noMatch') : t('ownerMonthly.payouts.empty', { month: monthName })}</p>
        <p className="text-sm text-foreground/70">{filtered ? t('ownerMonthly.payouts.noMatchHint') : t('ownerMonthly.payouts.emptyHint')}</p>
        {filtered ? <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={clear}>{t('ownerMonthly.filters.clear')}</Button> : null}
      </div>
    );
  } else {
    content = (
      <div className="space-y-4">
        <Cards totals={data.totals} rows={rows} monthName={monthName} />
        {upcoming.map((group) => (
          <PayoutTable key={group.currency} currency={group.currency} rows={group.rows} testId="payouts-upcoming"
            title={t('ownerMonthly.payouts.upcomingTitle', { name: currencyName(group.currency, format.locale), currency: group.currency })} />
        ))}
        {past.length > 0 ? <h2 className="text-lg font-semibold">{t('ownerMonthly.payouts.pastTitle', { month: monthName })}</h2> : null}
        {past.map((group) => (
          <PayoutTable key={group.currency} currency={group.currency} rows={group.rows} testId="payouts-past"
            title={t('ownerMonthly.payouts.pastCurrency', { name: currencyName(group.currency, format.locale), currency: group.currency })} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="payout-schedule-page">
      <PageHeader
        title={t('ownerMonthly.payouts.title')}
        description={t('ownerMonthly.payouts.description')}
        icon={CalendarClock}
        crumbs="auto"
        action={
          <Button asChild variant="outline" className="min-h-11 sm:min-h-10">
            <Link to={pathOf(WIRE_TRANSFERS_PATH)} data-testid="payout-schedule-wires">
              {t('ownerMonthly.payouts.toWires')}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        }
      />
      <FilterRow
        testId="payout-schedule-filters"
        label={t('listView.filters.title')}
        start={<MonthSwitcher bare period={period} onChange={(next) => update({ period: next })} />}
        pillsLabel={t('ownerMonthly.filters.state')}
        pillsTestId="payout-state-filter"
        pills={(['all', ...OWNER_TRANSFER_STATES] as const).map((value) => (
          <FilterPill
            key={value}
            aria-pressed={state === value}
            count={data ? data.rows.filter((row) => value === 'all' || transferStateOf(row.state) === value).length : undefined}
            onClick={() => update({ state: value })}
            data-testid={`payout-state-${value}`}
          >
            {t(value === 'all' ? 'ownerMonthly.filters.allStates' : `ownerMonthly.transferState.${value}`)}
          </FilterPill>
        ))}
        end={
          <FiltersMenu
            count={ownerId ? 1 : 0}
            onClear={filtered ? clear : undefined}
            clearLabel={t('ownerMonthly.filters.clear')}
            clearTestId="payout-schedule-clear"
            triggerTestId="payout-schedule-filters-button"
            panelTestId="payout-schedule-filters-panel"
          >
            <OwnerFilter value={ownerId} onChange={(owner) => update({ owner })} allowAll />
          </FiltersMenu>
        }
      />
      <p className="text-sm text-foreground/70 sm:hidden">{t('ownerMonthly.payouts.phoneNote')}</p>
      {content}
    </div>
  );
}
