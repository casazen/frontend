import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { isStayDate, todayInRome } from '@/lib/stay-dates';
import { usePeriodLedger } from '@/queries/use-payment-ledger';
import type { PaymentLedgerCurrencyTotal, PaymentLedgerLine } from '@/types';
import {
  defaultPeriod,
  documentLinkOf,
  formatLedgerAmount,
  LEDGER_DAY_LIMITS,
  LEDGER_PAGE_SIZE,
  ledgerReadOf,
  periodProblemOf,
  type LedgerPeriod,
} from '../lib/payment-ledger';
import { PaymentLedgerTable } from './payment-ledger-table';

const NO_LINES: readonly PaymentLedgerLine[] = [];

/**
 * «Per prenotazione e periodo» on the payments page (FIS-05, NF-85, E06/F04/US01/T04): the payment ledger of a period, the same table as the booking has with the
 * booking of each line beside it, a page at a time (the server pages it and counts the lines). It opens on the month that is on; both days are asked, because the server
 * would read the whole history for a day left out and refuses a first day after the last, so it is asked for neither: the screen says why and shows nothing of an
 * earlier choice. The days are in the screen and nowhere else: not in the address, not in the browser's storage.
 *
 * It is for who may read payments (`payment.read`): without it nothing is asked. The server narrows the lines to the properties the caller reaches. The table adds
 * no total of money across currencies; with `paymentLedgerTotals` it splits the page by currency under the totals of the whole period the server counts. A read that failed is a failed read, with a retry, and is never
 * an empty period; a refusal of the server (403) is told as a refusal and not as a failure.
 */
export function PaymentLedgerPeriod() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canRead = hasPermission('short-rent', 'payment.read');
  const [params, setParams] = useSearchParams();
  const [local, setLocal] = useState<LedgerPeriod>(() => defaultPeriod(todayInRome()));
  const linked = params.get('ledger') === '1';
  const day = (part: keyof LedgerPeriod) => {
    const value = params.get(part);
    return value !== null && (value === '' || isStayDate(value)) ? value : local[part];
  };
  const period = linked ? { from: day('from'), to: day('to') } : local;
  const [page, setPage] = useState(1);
  const problem = periodProblemOf(period);
  const enabled = canRead && problem === null;
  const ledger = usePeriodLedger({ from: period.from, to: period.to }, page, LEDGER_PAGE_SIZE, { enabled });

  if (!canRead) return null;

  const read = ledgerReadOf({ enabled, isError: ledger.isError, status: getHttpStatus(ledger.error), hasData: ledger.data !== undefined });
  const data = read === 'ok' ? ledger.data : undefined;

  if (data && page > 1 && data.items.length === 0 && data.totalCount > 0 && !ledger.isPlaceholderData) {
    setPage(Math.ceil(data.totalCount / LEDGER_PAGE_SIZE));
  }

  const choose = (part: keyof LedgerPeriod, value: string) => {
    if (linked) {
      const next = new URLSearchParams(params);
      next.set(part, value);
      setParams(next, { replace: true });
    } else {
      setLocal((current) => ({ ...current, [part]: value }));
    }
    setPage(1);
  };

  return (
    <div className="space-y-4" data-testid="payment-ledger-period">
      <div role="group" aria-label={t('paymentLedger.period.label')} className="flex flex-wrap items-end gap-3">
        <Field label={t('listView.filters.from')} className="w-full sm:w-44">
          <Input
            type="date"
            value={period.from}
            min={LEDGER_DAY_LIMITS.min}
            max={LEDGER_DAY_LIMITS.max}
            onChange={(event) => choose('from', event.target.value)}
            data-testid="payment-ledger-from"
          />
        </Field>
        <Field label={t('listView.filters.to')} className="w-full sm:w-44">
          <Input
            type="date"
            value={period.to}
            min={LEDGER_DAY_LIMITS.min}
            max={LEDGER_DAY_LIMITS.max}
            onChange={(event) => choose('to', event.target.value)}
            data-testid="payment-ledger-to"
          />
        </Field>
      </div>

      {problem === 'order' ? (
        <p role="alert" className="text-sm text-destructive" data-testid="payment-ledger-period-problem" data-problem={problem}>
          {t('listView.filters.dateOrder')}
        </p>
      ) : problem === 'incomplete' ? (
        <p className="text-sm text-foreground/70" data-testid="payment-ledger-period-problem" data-problem={problem}>
          {t('paymentLedger.period.incomplete')}
        </p>
      ) : read === 'forbidden' ? (
        // The read accepts a 403 (`listLedger`), so the shared client does not move the person to the no-access page: the refusal is told here, in words, with no retry and no table.
        <p className="text-sm text-foreground/70" data-testid="payment-ledger-forbidden">
          {t('paymentLedger.period.forbidden')}
        </p>
      ) : flags.paymentLedgerTotals && data && data.items.length > 0 ? (
        <div className="space-y-6" data-testid="payment-ledger-by-currency">
          {groupsOf(data.items, data.totals).map((group) => (
            <LedgerCurrencyGroup
              key={group.currency}
              group={group}
              documentHref={documentLinkOf(hasPermission, flags)}
              isRefreshing={ledger.isPlaceholderData || ledger.isFetching}
            />
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-foreground/70" data-testid="payment-ledger-count">
              {t('paymentLedger.period.count', { count: data.totalCount })}
            </p>
            <ListPagination page={page} pageSize={LEDGER_PAGE_SIZE} totalCount={data.totalCount} onPageChange={setPage} />
          </div>
        </div>
      ) : (
        <PaymentLedgerTable
          lines={data?.items ?? NO_LINES}
          label={t('paymentLedger.period.tableLabel')}
          showBooking
          documentHref={documentLinkOf(hasPermission, flags)}
          isLoading={read === 'loading'}
          isError={read === 'failed' || read === 'notFound'}
          error={ledger.error}
          errorTitle={t('paymentLedger.period.loadError')}
          onRetry={() => void ledger.refetch()}
          isRefreshing={ledger.isPlaceholderData || (read === 'ok' && ledger.isFetching)}
          empty={{ icon: Wallet, title: t('paymentLedger.period.emptyTitle'), description: t('paymentLedger.period.emptyDescription') }}
          footer={
            data && data.totalCount > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-foreground/70" data-testid="payment-ledger-count">
                  {t('paymentLedger.period.count', { count: data.totalCount })}
                </p>
                <ListPagination page={page} pageSize={LEDGER_PAGE_SIZE} totalCount={data.totalCount} onPageChange={setPage} />
              </div>
            ) : null
          }
          testId="payment-ledger-period-table"
        />
      )}
    </div>
  );
}

interface LedgerCurrencyGroupData {
  currency: string;
  lines: PaymentLedgerLine[];
  total?: PaymentLedgerCurrencyTotal;
}

/** EUR and CHF never add up: one group per currency, in the order of the server's totals, then any currency of the page they leave out. */
function groupsOf(items: readonly PaymentLedgerLine[], totals: readonly PaymentLedgerCurrencyTotal[] | undefined): LedgerCurrencyGroupData[] {
  const groups = new Map<string, LedgerCurrencyGroupData>();
  for (const total of totals ?? []) groups.set(total.currency, { currency: total.currency, lines: [], total });
  for (const line of items) {
    const group = groups.get(line.currency) ?? { currency: line.currency, lines: [] };
    group.lines.push(line);
    groups.set(line.currency, group);
  }
  return [...groups.values()];
}

function currencyName(currency: string, language: string): string {
  try {
    const name = new Intl.DisplayNames([language], { type: 'currency' }).of(currency) ?? currency;
    return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
  } catch {
    return currency;
  }
}

function LedgerCurrencyGroup({ group, documentHref, isRefreshing }: { group: LedgerCurrencyGroupData; documentHref: string | null; isRefreshing: boolean }) {
  const { t, i18n } = useTranslation();
  const name = currencyName(group.currency, i18n.language);
  const money = (amount: number) => formatLedgerAmount(amount, group.currency, i18n.language);
  const total = group.total;
  const parts = total
    ? [
        t('paymentLedger.period.totals.lines', { count: total.lines }),
        t('paymentLedger.period.totals.paid', { amount: money(total.paid) }),
        t('paymentLedger.period.totals.toCollect', { amount: money(total.toCollect) }),
        ...(total.refunded ? [t('paymentLedger.period.totals.refunded', { amount: money(total.refunded) })] : []),
        ...(total.partiallyRefunded ? [t('paymentLedger.period.totals.partiallyRefunded', { amount: money(total.partiallyRefunded) })] : []),
      ]
    : [];
  return (
    <section aria-label={name} className="space-y-2" data-testid="payment-ledger-currency" data-currency={group.currency}>
      <div>
        <h3 className="text-base font-semibold">{name}</h3>
        {total ? (
          <p className="text-sm text-foreground/70" data-testid="payment-ledger-currency-total">
            {t('paymentLedger.period.totals.title')} {parts.join(' · ')}
          </p>
        ) : null}
      </div>
      {group.lines.length > 0 ? (
        <PaymentLedgerTable
          lines={group.lines}
          label={t('paymentLedger.period.currencyTableLabel', { currency: name })}
          showBooking
          documentHref={documentHref}
          isRefreshing={isRefreshing}
          testId="payment-ledger-period-table"
        />
      ) : (
        <p className="text-sm text-foreground/70" data-testid="payment-ledger-currency-elsewhere">
          {t('paymentLedger.period.otherPages')}
        </p>
      )}
    </section>
  );
}
