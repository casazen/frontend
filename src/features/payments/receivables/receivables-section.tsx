import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { AlertTriangle, BellRing, CalendarClock, Clock, Inbox, Link2, Loader2, Plus, Send, Store } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusPill } from '@/components/shared/status/status-pill';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, copyTextToClipboard } from '@/lib/utils';
import { useRemindPayment } from '@/queries/use-booking-workspace';
import { useCreatePaymentLink } from '@/queries/use-bookings';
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

function RemindButton({ row }: { row: PaymentReceivable }) {
  const { t } = useTranslation();
  const remind = useRemindPayment(row.bookingId);
  const send = async () => {
    try {
      await remind.mutateAsync();
      toast.success(t('stayJourney.panel.payment.reminded'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      if (getHttpStatus(failure) === 429 && (code === undefined || code === 'payment_reminder_too_soon')) toast.warning(t('apiErrors.codes.paymentReminderTooSoon'));
      else toast.error(getProblemMessage(failure, t) ?? t('stayJourney.panel.payment.remindFailed'));
    }
  };
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={remind.isPending} onClick={() => void send()}
      aria-label={t('payment.receivables.actions.remindFor', { name: row.guestName })} data-testid={`receivable-remind-${row.bookingId}`}>
      {remind.isPending ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <BellRing aria-hidden="true" />}
      {t('payment.receivables.actions.remind')}
    </Button>
  );
}

function SendLinkButton({ row }: { row: PaymentReceivable }) {
  const { t } = useTranslation();
  const link = useCreatePaymentLink();
  const send = () =>
    link.mutate(row.bookingId, {
      onSuccess: (made) => {
        if (made.emailSent) {
          toast.success(t('booking.create.done.paymentLink.sent'));
          return;
        }
        // The link is a credential given this once: the host copies it from the notice, nothing keeps it.
        toast.warning(t('booking.create.done.paymentLink.notEmailed'), {
          action: { label: t('booking.create.done.paymentLink.copy'), onClick: () => void copyTextToClipboard(made.paymentLinkUrl).catch(() => toast.error(t('booking.create.done.paymentLink.copyFailed'))) },
        });
      },
      onError: (failure) => toast.error(getProblemMessage(failure, t) ?? t('booking.create.done.paymentLink.sendFailed')),
    });
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={link.isPending} onClick={send}
      aria-label={t('payment.receivables.actions.sendLinkFor', { name: row.guestName })} data-testid={`receivable-send-link-${row.bookingId}`}>
      {link.isPending ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Send aria-hidden="true" />}
      {t('payment.receivables.actions.sendLink')}
    </Button>
  );
}

function RowAction({ row, canRecord, canSendLinks, onRecord, recordHref }: ReceivablesSectionProps & { row: PaymentReceivable }) {
  const { t } = useTranslation();
  const action = actionOf(row);
  if (action === 'remind' && canSendLinks) return <RemindButton row={row} />;
  if (action === 'sendLink' && canSendLinks) return <SendLinkButton row={row} />;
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
      <div role="group" aria-label={t('payment.receivables.filtersLabel')} className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-foreground/75" aria-hidden="true">{t('payment.receivables.filtersLabel')}</span>
        {RECEIVABLE_PILLS.map((pill) => {
          const active = filter === pill;
          return (
            <button
              key={pill}
              type="button"
              aria-pressed={active}
              onClick={() => go({ filter: active ? 'all' : pill })}
              data-testid={`receivables-filter-${pill}`}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition-colors sm:min-h-9',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                active ? 'border-(--ink-700) bg-(--ink-700) text-white' : 'bg-background text-foreground/80 hover:bg-muted hover:text-foreground',
              )}
            >
              {t(`payment.receivables.filters.${pill}`)}
              {counts?.[pill] !== undefined ? (
                <>
                  {' '}
                  <span className="ms-1 tabular-nums opacity-80" data-testid={`receivables-filter-${pill}-count`}>{counts[pill]}</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>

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
