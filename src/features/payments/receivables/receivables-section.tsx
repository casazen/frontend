import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarClock, Clock, Inbox, Link2, Plus, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { StatusPill } from '@/components/shared/status/status-pill';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { usePaymentReceivables } from '@/queries/use-payment-receivables';
import type { PaymentReceivable, PaymentReceivableTotal } from '@/types/payment-receivables.types';
import {
  actionOf,
  currencyName,
  filterOf,
  groupByCurrency,
  pageOf,
  RECEIVABLE_PILLS,
  RECEIVABLES_PAGE_SIZE,
  STATE_TONE,
  stateOf,
  type ReceivableState,
} from './receivables-model';
import { RemindPaymentButton, SendPaymentLinkButton } from './receivable-actions';

const STATE_ICON = { overdue: AlertTriangle, linkSent: Link2, dueSoon: Clock, upcoming: CalendarClock, fromChannel: Store } as const;

const FILTER_PARAM = 'rf';
const PAGE_PARAM = 'rpage';

export interface ReceivablesSectionProps {
  /** Who may record payments (`payment.write`). */
  canRecord: boolean;
  /** Who may also send the link and the reminder, which change the booking (`booking.write` with `payment.write`). */
  canSendLinks: boolean;
  /** Opens the panel «Registra incasso» on the booking; without it the row links to the page of the recording. */
  onRecord?: (bookingId: string) => void;
  recordHref: (bookingId: string) => string;
}

function StatePill({ state }: { state: ReceivableState }) {
  const { t } = useTranslation();
  return (
    <StatusPill tone={STATE_TONE[state]} icon={STATE_ICON[state]} data-testid="receivable-state">
      {t(`payment.receivables.state.${state}`)}
    </StatusPill>
  );
}

function RowAction({ row, canRecord, canSendLinks, onRecord, recordHref }: ReceivablesSectionProps & { row: PaymentReceivable }) {
  const { t } = useTranslation();
  const action = actionOf(row);
  if (action === 'remind' && canSendLinks) return <RemindPaymentButton bookingId={row.bookingId} guestName={row.guestName} />;
  if (action === 'sendLink' && canSendLinks) return <SendPaymentLinkButton bookingId={row.bookingId} guestName={row.guestName} />;
  if (action === null || !canRecord) return <span aria-hidden="true">—</span>;
  const label = t('payment.receivables.actions.recordFor', { name: row.guestName });
  return onRecord ? (
    <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => onRecord(row.bookingId)} aria-label={label} data-testid={`receivable-record-${row.bookingId}`}>
      <Plus aria-hidden="true" />
      {t('payment.receivables.actions.record')}
    </Button>
  ) : (
    <Button asChild size="sm" variant="outline" className="min-h-11 sm:min-h-9">
      <Link to={recordHref(row.bookingId)} aria-label={label} data-testid={`receivable-record-${row.bookingId}`}>
        <Plus aria-hidden="true" />
        {t('payment.receivables.actions.record')}
      </Link>
    </Button>
  );
}

function useDue() {
  const { t, i18n } = useTranslation();
  const today = todayInRome();
  return (row: PaymentReceivable) =>
    row.dueDate === today ? t('payment.receivables.today') : formatStayDate(row.dueDate, i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit' });
}

function CurrencyTable({ currency, rows, total, ...actions }: ReceivablesSectionProps & { currency: string; rows: PaymentReceivable[]; total?: PaymentReceivableTotal }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const titleId = useId();
  const due = useDue();
  const money = (amount: number) => formatMoney(amount, currency, locale, t);
  const name = currencyName(currency, locale);
  const payer = (row: PaymentReceivable) => t(`payment.receivables.payer.${row.payer}`);
  const totalLine = total ? t('payment.receivables.total', { count: total.count, amount: money(total.amount) }) : null;

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border bg-card" data-testid={`receivables-${currency}`}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-3">
        <h3 id={titleId} className="text-base font-semibold">{t('payment.receivables.tableTitle', { currency: name })}</h3>
        {total && total.overdueAmount > 0 ? (
          <p className="text-sm font-medium text-destructive" data-testid={`receivables-${currency}-overdue`}>{t('dashboard.kpi.ofWhichOverdue', { amount: money(total.overdueAmount) })}</p>
        ) : null}
      </header>

      <ul className="divide-y sm:hidden" data-testid={`receivables-${currency}-list`}>
        {rows.map((row) => (
          <li key={`${row.bookingId}-${row.payer}`} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link to={`${BOOKINGS_PATH}/${row.bookingId}`} className="font-semibold break-words hover:underline">{row.guestName}</Link>
                <p className="text-sm text-foreground/75 break-words">{[payer(row), due(row), row.propertyName].join(' · ')}</p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{money(row.amount)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatePill state={stateOf(row)} />
              <RowAction row={row} {...actions} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm" data-testid={`receivables-${currency}-table`}>
          <thead className="bg-muted/60 text-left text-xs font-semibold text-foreground/75">
            <tr>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.booking')}</th>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.property')}</th>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.payer')}</th>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.due')}</th>
              <th scope="col" className="px-4 py-2 text-right">{t('payment.receivables.columns.amount')}</th>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.state')}</th>
              <th scope="col" className="px-4 py-2">{t('payment.receivables.columns.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.bookingId}-${row.payer}`} className="border-t" data-testid={`receivable-row-${row.bookingId}-${row.payer}`}>
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  <Link to={`${BOOKINGS_PATH}/${row.bookingId}`} className="font-semibold hover:underline">{row.guestName}</Link>
                  <span className="block font-mono text-xs text-foreground/70">{row.bookingCode}</span>
                </th>
                <td className="px-4 py-2">{row.propertyName}</td>
                <td className="px-4 py-2">{payer(row)}</td>
                <td className="px-4 py-2 whitespace-nowrap">{due(row)}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums whitespace-nowrap">{money(row.amount)}</td>
                <td className="px-4 py-2"><StatePill state={stateOf(row)} /></td>
                <td className="px-4 py-2"><RowAction row={row} {...actions} /></td>
              </tr>
            ))}
          </tbody>
          {total ? (
            <tfoot>
              <tr className="border-t bg-muted/40 font-semibold">
                <th scope="row" colSpan={4} className="px-4 py-2 text-left">{t('payment.receivables.totalLabel', { currency: name.toLocaleLowerCase(locale), count: total.count })}</th>
                <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap" data-testid={`receivables-${currency}-total`}>{money(total.amount)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {totalLine ? <p className="border-t px-4 py-2 text-sm font-semibold sm:hidden" data-testid={`receivables-${currency}-total-line`}>{totalLine}</p> : null}
    </section>
  );
}

/**
 * The list «Da incassare» (backend `PaymentReceivables`): what guests and channels still owe, one table per currency with the total of every row of
 * the filter, never summed across currencies. The filter and the page stay in the address next to the chip of the payments list.
 */
export function ReceivablesSection(props: ReceivablesSectionProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const filter = filterOf(params.get(FILTER_PARAM));
  const page = pageOf(params.get(PAGE_PARAM));
  const receivables = usePaymentReceivables({ filter, page, pageSize: RECEIVABLES_PAGE_SIZE }, true);
  const data = receivables.data;
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1;
  const counts = data?.counts;
  const groups = data ? groupByCurrency(data.items, data.totals.map((total) => total.currency)) : [];

  const go = (next: { filter?: string; page?: number }) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (next.filter !== undefined) {
        if (next.filter === 'all') copy.delete(FILTER_PARAM);
        else copy.set(FILTER_PARAM, next.filter);
        copy.delete(PAGE_PARAM);
      }
      if (next.page !== undefined) {
        if (next.page <= 1) copy.delete(PAGE_PARAM);
        else copy.set(PAGE_PARAM, String(next.page));
      }
      return copy;
    }, { replace: true });

  return (
    <section aria-labelledby="receivables-title" className="space-y-3" data-testid="payment-receivables">
      <h2 id="receivables-title" className="text-lg font-semibold tracking-tight">{t('payment.receivables.title')}</h2>
      <FilterRow
        label={t('listView.filters.title')}
        pillsLabel={t('payment.receivables.filtersLabel')}
        pills={(['all', ...RECEIVABLE_PILLS] as const).map((pill) => (
          <FilterPill key={pill} aria-pressed={filter === pill} count={counts?.[pill]} onClick={() => go({ filter: pill })} data-testid={`receivables-filter-${pill}`}>
            {t(pill === 'all' ? 'listView.filters.all' : `payment.receivables.filters.${pill}`)}
          </FilterPill>
        ))}
      />

      {receivables.isLoading ? (
        <div className="space-y-2" aria-busy="true" data-testid="receivables-loading">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : receivables.isError ? (
        <Alert
          variant="danger"
          data-testid="receivables-error"
          action={<Button type="button" size="sm" variant="outline" onClick={() => void receivables.refetch()}>{t('payment.receivables.retry')}</Button>}
        >
          {t('payment.receivables.loadError')}
        </Alert>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-4 py-8 text-center" data-testid="receivables-empty">
          <Inbox aria-hidden="true" className="size-8 text-foreground/60" />
          <p className="font-semibold">{t(filter === 'all' ? 'payment.receivables.empty' : 'payment.receivables.emptyFiltered')}</p>
          {filter !== 'all' ? (
            <Button type="button" size="sm" variant="outline" onClick={() => go({ filter: 'all' })}>{t('payment.receivables.clearFilter')}</Button>
          ) : null}
        </div>
      ) : (
        <>
          {groups.map((group) => (
            <CurrencyTable key={group.currency} currency={group.currency} rows={group.rows} total={data?.totals.find((total) => total.currency === group.currency)} {...props} />
          ))}
          {pages > 1 ? (
            <nav aria-label={t('payment.receivables.pagination')} className="flex flex-wrap items-center justify-end gap-2" data-testid="receivables-pagination">
              <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={page <= 1} onClick={() => go({ page: page - 1 })}>{t('payment.receivables.previous')}</Button>
              <span className="text-sm" aria-live="polite">{t('payment.receivables.page', { page, pages })}</span>
              <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={page >= pages} onClick={() => go({ page: page + 1 })}>{t('payment.receivables.next')}</Button>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
