import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import { useHeldKeys } from '@/lib/hold-for-undo';
import { formatCurrency } from '@/lib/utils';
import { useRentRegister } from '@/queries/use-rent-register';
import type { RentRegisterRow } from '@/types';
import { RecordRentPaymentDialog } from '../components/record-rent-payment-dialog';
import { leaseTenantName } from '../lib/lease-list-format';
import { rentBreakdown } from '../lib/rent-breakdown';
import { isOpenInstallment, paymentKey, rentInstallmentPath, rentRegisterPath, shortDay } from '../lib/rent-register';

export function OverdueRents({ month, current, count }: { month: string; current: string; count: number }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canManage = hasPermission('long-rent', 'lease.create');
  const held = useHeldKeys();
  const [selected, setSelected] = useState<RentRegisterRow>();
  const register = useRentRegister({ month, status: 'Overdue', page: 1, pageSize: 25 });
  const items = register.isPlaceholderData || register.isError ? [] : register.data?.items.filter(row => row.isOverdue && isOpenInstallment(row.status)).slice(0, 3) ?? [];
  const to = rentRegisterPath(month, current, 'overdue');

  return (
    <section className="min-w-0" data-testid="overview-overdue">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2">
        <h2 className="text-lg font-semibold">{t('leaseDesk.overdue', { count })}</h2>
        <Link to={to} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text">{t('leaseDesk.openOverdue')} →</Link>
      </div>
      {register.isPending && <p role="status">{t('longRentOverview.loading')}</p>}
      {register.isError && <p role="alert" className="text-sm">{t('longRentRents.loadError')}</p>}
      <ul className="divide-y border-y">
        {items.map(row => {
          const balance = rentBreakdown(row);
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-x-3 py-2">
              <Link to={rentInstallmentPath(row.leaseId, row.id)} className="min-w-32 flex-1 text-sm hover:underline">
                <strong className="block break-words">{leaseTenantName(row, t)}</strong>
                <span className="text-muted-foreground">{row.propertyName} · {shortDay(row.dueDate, i18n.language)}</span>
              </Link>
              <span className="text-end text-sm font-semibold tabular-nums text-danger-foreground">
                {formatCurrency(balance.residual, row.currency)}
                {balance.paid > 0 && <small className="block font-normal text-muted-foreground">{t('leaseDesk.received', { amount: formatCurrency(balance.paid, row.currency) })}</small>}
              </span>
              {canManage && balance.residual > 0 && (
                <Button variant="outline" className="min-h-11" disabled={held.has(paymentKey(row.id))} onClick={() => setSelected(row)} data-testid={`overview-record-${row.id}`}>
                  {t('longRentRents.actions.record')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {selected && <RecordRentPaymentDialog row={selected} onClose={() => setSelected(undefined)} />}
    </section>
  );
}
