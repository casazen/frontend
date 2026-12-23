import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Inbox, Scale } from 'lucide-react';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { FilterRow } from '@/components/shared/filter-row';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { currencyName } from '@/features/payments/receivables/receivables-model';
import { useOwnerPropertyBalances } from '@/queries/use-owner-monthly-statement';
import type { OwnerPropertyBalance } from '@/types/owner-monthly-statement.types';
import { OwnerAccountingError } from '../components/owner-accounting-error';
import { shortId } from '../owner-accounting-model';
import { useOwnerFormat } from '../use-owner-format';
import { balanceCards, groupByCurrency, sumOf } from './monthly-statement-model';
import { OwnerFilter } from './statement-controls';

export function PropertyBalancesPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="property-balances-page" title={t('ownerMonthly.balances.title')} description={t('ownerMonthly.balances.description')} loadingLabel={t('ownerMonthly.balances.loading')}>
      <PropertyBalancesBody />
    </AgencyFinanceGate>
  );
}

function useBalanceLabels() {
  const { t } = useTranslation();
  return {
    property: (row: OwnerPropertyBalance) => (row.propertyId === null ? t('ownerMonthly.balances.ownerLevel') : row.propertyName || t('ownerMonthly.balances.unnamedProperty')),
    owner: (row: OwnerPropertyBalance) => row.ownerName || t('ownerAccounting.owner.unnamed', { id: shortId(row.ownerId) }),
  };
}

function DebitPill() {
  const { t } = useTranslation();
  return <StatusPill tone="danger" icon={AlertTriangle} data-testid="balance-debit">{t('ownerMonthly.balances.debit')}</StatusPill>;
}

function BalanceTable({ currency, rows }: { currency: string; rows: OwnerPropertyBalance[] }) {
  const { t } = useTranslation();
  const format = useOwnerFormat();
  const labels = useBalanceLabels();
  const titleId = useId();
  const money = (amount: number) => format.money(amount, currency);
  const keyOf = (row: OwnerPropertyBalance) => `${row.ownerId}-${row.propertyId ?? 'owner'}`;
  const total = sumOf(rows.map((row) => row.balance));
  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border bg-card" data-testid={`balances-${currency}`}>
      <header className="flex flex-wrap items-baseline gap-x-3 border-b px-4 py-3">
        <h2 id={titleId} className="text-base font-semibold">{t('ownerMonthly.balances.tableTitle', { name: currencyName(currency, format.locale), currency })}</h2>
        <p className="text-sm text-foreground/70">{t('ownerMonthly.balances.rows', { count: rows.length })}</p>
      </header>
      <ul className="divide-y sm:hidden" data-testid={`balances-${currency}-list`}>
        {rows.map((row) => (
          <li key={keyOf(row)} className="flex items-start justify-between gap-3 px-4 py-3" data-testid={`balance-${keyOf(row)}`}>
            <div className="min-w-0">
              <p className="font-semibold break-words">{labels.property(row)}</p>
              <p className="text-sm text-foreground/75 break-words">{labels.owner(row)}</p>
              {row.propertyId === null ? <p className="text-xs text-foreground/70">{t('ownerMonthly.balances.ownerLevelHint')}</p> : null}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className={row.balance < 0 ? 'font-semibold tabular-nums text-destructive' : 'font-semibold tabular-nums'}>{money(row.balance)}</span>
              {row.balance < 0 ? <DebitPill /> : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm" data-testid={`balances-${currency}-table`}>
          <thead className="bg-muted/60 text-left text-xs font-semibold text-foreground/75">
            <tr>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.balances.columns.property')}</th>
              <th scope="col" className="px-4 py-2">{t('ownerMonthly.balances.columns.owner')}</th>
              <th scope="col" className="px-4 py-2 text-right">{t('ownerMonthly.balances.columns.balance')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={keyOf(row)} className="border-t" data-testid={`balance-row-${keyOf(row)}`}>
                <th scope="row" className="px-4 py-2 text-left font-semibold">
                  {labels.property(row)}
                  {row.propertyId === null ? <span className="block text-xs font-normal text-foreground/70">{t('ownerMonthly.balances.ownerLevelHint')}</span> : null}
                </th>
                <td className="px-4 py-2">{labels.owner(row)}</td>
                <td className="px-4 py-2 text-right">
                  <span className="inline-flex items-center gap-2">
                    {row.balance < 0 ? <DebitPill /> : null}
                    <span className={row.balance < 0 ? 'font-semibold tabular-nums text-destructive' : 'font-semibold tabular-nums'}>{money(row.balance)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t bg-muted/40 font-semibold">
              <th scope="row" colSpan={2} className="px-4 py-2 text-left">{t('ownerMonthly.balances.total', { currency })}</th>
              <td className="px-4 py-2 text-right tabular-nums" data-testid={`balances-${currency}-total`}>{money(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="border-t px-4 py-2 text-sm font-semibold sm:hidden">{t('ownerMonthly.balances.totalLine', { currency, amount: money(total) })}</p>
    </section>
  );
}

function PropertyBalancesBody() {
  const { t } = useTranslation();
  const format = useOwnerFormat();
  const [params, setParams] = useSearchParams();
  const ownerId = params.get('owner') ?? '';
  const balances = useOwnerPropertyBalances(ownerId || undefined);
  const setOwner = (owner: string) => setParams(owner ? { owner } : {}, { replace: true });
  const rows = balances.data ?? [];
  const groups = groupByCurrency(rows);

  let content;
  if (balances.isPending) {
    content = <SkeletonCard lines={4} label={t('ownerMonthly.balances.loading')} />;
  } else if (balances.isError) {
    content = <OwnerAccountingError error={balances.error} title={t('ownerMonthly.balances.loadError')} onRetry={() => void balances.refetch()} />;
  } else if (rows.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-4 py-8 text-center" data-testid="balances-empty">
        <Inbox aria-hidden="true" className="size-8 text-foreground/60" />
        <p className="font-semibold">{t(ownerId ? 'ownerMonthly.balances.noMatch' : 'ownerMonthly.balances.empty')}</p>
        {ownerId ? <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setOwner('')}>{t('ownerMonthly.filters.clear')}</Button> : null}
      </div>
    );
  } else {
    content = (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="balance-cards">
          {balanceCards(rows).map((card) => (
            <div key={card.currency} className="contents">
              <div className="rounded-xl border bg-card p-4" data-testid={`balance-card-due-${card.currency}`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.balances.due', { currency: card.currency })}</p>
                <p className="text-xl font-semibold tabular-nums">{format.money(card.due, card.currency)}</p>
                <p className="text-sm text-foreground/70">{t('ownerMonthly.balances.rows', { count: card.dueCount })}</p>
              </div>
              {card.debitCount > 0 ? (
                <div className="rounded-xl border bg-card p-4" data-testid={`balance-card-debit-${card.currency}`}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('ownerMonthly.balances.debitCard', { currency: card.currency })}</p>
                  <p className="text-xl font-semibold tabular-nums text-destructive">{format.money(card.debit, card.currency)}</p>
                  <p className="text-sm text-foreground/70">{t('ownerMonthly.balances.rows', { count: card.debitCount })}</p>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        {groups.map((group) => <BalanceTable key={group.currency} currency={group.currency} rows={group.rows} />)}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="property-balances-page">
      <PageHeader title={t('ownerMonthly.balances.title')} description={t('ownerMonthly.balances.description')} icon={Scale} crumbs="auto" />
      <FilterRow label={t('listView.filters.title')} start={<OwnerFilter bare value={ownerId} onChange={setOwner} allowAll />} />
      <p className="text-sm text-foreground/70">{t('ownerMonthly.balances.hint')}</p>
      {content}
    </div>
  );
}
