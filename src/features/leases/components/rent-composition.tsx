import type { RentRegisterRow } from '@/types';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/utils';
import { rentBreakdown, type RentMoneySource } from '../lib/rent-breakdown';

const LINES = [
  ['rent', 'rent'],
  ['condominiumAdvance', 'advance'],
  ['condominiumSettlement', 'settlement'],
  ['other', 'other'],
  ['total', 'total'],
  ['paid', 'paid'],
  ['residual', 'residual'],
] as const;

export function RentComposition({ row, currency }: { row: RentMoneySource; currency: string }) {
  const { t } = useTranslation();
  const parts = rentBreakdown(row);
  return (
    <dl className="min-w-44 space-y-0.5 text-sm" data-testid="rent-composition">
      {LINES.map(([field, key]) => {
        const value = parts[field];
        return (
          <div key={field} className="flex items-baseline justify-between gap-3">
            <dt className="text-foreground/70">{t(`rent.composition.${key}`)}</dt>
            <dd className="whitespace-nowrap font-medium" data-testid={`rent-composition-${field}`}>
              {value === null ? '—' : formatCurrency(value, currency)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function RentBalance({ row }: { row: RentRegisterRow }) {
  const { t } = useTranslation();
  const balance = rentBreakdown(row);
  return (
    <details className="min-w-0 text-sm" onClick={(event) => event.stopPropagation()}>
      <summary className="min-h-11 cursor-pointer py-1 font-semibold tabular-nums">
        {balance.paid > 0 && balance.residual > 0
          ? t('leaseDesk.balance', { amount: formatCurrency(balance.residual, row.currency) })
          : formatCurrency(balance.total, row.currency)}
        {balance.paid > 0 && balance.residual > 0 && (
          <span className="block text-xs font-normal text-muted-foreground">
            {t('leaseDesk.received', { amount: formatCurrency(balance.paid, row.currency) })}
          </span>
        )}
      </summary>
      <RentComposition row={row} currency={row.currency} />
    </details>
  );
}
