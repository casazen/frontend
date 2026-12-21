import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { useHeldKeys } from '@/lib/hold-for-undo';
import { formatCurrency } from '@/lib/utils';
import { useRentRegister } from '@/queries/use-rent-register';
import type { RentRegisterRow } from '@/types';
import { RecordRentPaymentDialog } from '../components/record-rent-payment-dialog';
import { RentReminderDialog } from '../components/rent-reminder-dialog';
import { leaseTenantName } from '../lib/lease-list-format';
import { rentBreakdown } from '../lib/rent-breakdown';
import { isOpenInstallment, monthName, paymentKey, reminderKey, rentInstallmentPath, rentRegisterPath } from '../lib/rent-register';

const SHOWN = 3;

/**
 * Canoni in ritardo (board 130, notes 3-4): who is late, by how much and since when, with the reminder and the payment that closes it.
 * The register is the place for the rest: the overdue rents of the month are a click away.
 */
export function OverdueRents({ month, current, count }: { month: string; current: string; count: number }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canManage = hasPermission('long-rent', 'lease.create');
  const held = useHeldKeys();
  const phone = useMediaQuery(PHONE_QUERY);
  const [recording, setRecording] = useState<RentRegisterRow>();
  const [reminding, setReminding] = useState<RentRegisterRow>();
  const register = useRentRegister({ month, status: 'Overdue', page: 1, pageSize: 25 });
  const items = register.isPlaceholderData || register.isError ? [] : register.data?.items.filter(row => row.isOverdue && isOpenInstallment(row.status)).slice(0, SHOWN) ?? [];

  const actionsOf = (row: RentRegisterRow, residual: number) => (
    <div className="flex flex-wrap justify-end gap-2">
      {canManage && (row.canRemind || row.canWhatsAppRemind) && (
        <Button variant="outline" size="sm" className="min-h-11" disabled={held.has(reminderKey(row.id))} onClick={() => setReminding(row)} data-testid={`overview-remind-${row.id}`}>
          {held.has(reminderKey(row.id)) ? t('longRentRents.actions.reminding') : t('longRentRents.actions.remind')}
        </Button>
      )}
      {canManage && residual > 0 && (
        <Button variant="ghost" size="sm" className="min-h-11" disabled={held.has(paymentKey(row.id))} onClick={() => setRecording(row)} data-testid={`overview-record-${row.id}`}>
          {t('longRentRents.actions.record')}
        </Button>
      )}
    </div>
  );

  return (
    <PlainSection
      className="min-w-0"
      title={t('longRentOverview.overdue.title')}
      count={count}
      actionLabel={t('longRentOverview.rents.all')}
      href={rentRegisterPath(month, current, 'overdue')}
      data-testid="overview-overdue"
    >
      {register.isPending && <p role="status">{t('longRentOverview.loading')}</p>}
      {register.isError && <p role="alert" className="text-sm">{t('longRentRents.loadError')}</p>}
      {items.length > 0 && phone && (
        <ul className="divide-y border-y">
          {items.map(row => {
            const balance = rentBreakdown(row);
            return (
              <li key={row.id} className="space-y-2 py-2">
                <Link to={rentInstallmentPath(row.leaseId, row.id)} className="flex items-start justify-between gap-3 text-sm hover:underline">
                  <span className="min-w-0">
                    <strong className="block break-words">{leaseTenantName(row, t)}</strong>
                    <span className="text-foreground/70">{t('longRentOverview.overdue.rentOf', { property: row.propertyName, month: monthName(row.periodStart.slice(0, 7), i18n.language, false) })}</span>
                  </span>
                  <span className="shrink-0 text-end font-semibold tabular-nums">
                    {formatCurrency(balance.residual, row.currency)}
                    <small className="block font-normal text-danger-foreground">{row.daysOverdue ? t('longRentOverview.overdue.lateBy', { count: row.daysOverdue }) : t('longRentOverview.overdue.late')}</small>
                  </span>
                </Link>
                {actionsOf(row, balance.residual)}
              </li>
            );
          })}
        </ul>
      )}
      {items.length > 0 && !phone && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <caption className="sr-only">{t('longRentOverview.overdue.title')}</caption>
            <thead>
              <tr className="border-b text-left text-xs text-foreground/70">
                <th scope="col" className="py-2 pe-3 font-medium">{t('longRentOverview.overdue.columns.tenant')}</th>
                <th scope="col" className="py-2 pe-3 text-end font-medium">{t('longRentOverview.overdue.columns.amount')}</th>
                <th scope="col" className="py-2 pe-3 font-medium">{t('longRentOverview.overdue.columns.status')}</th>
                <th scope="col" className="py-2 text-end font-medium">{t('longRentOverview.overdue.columns.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map(row => {
                const balance = rentBreakdown(row);
                return (
                  <tr key={row.id}>
                    <th scope="row" className="py-2 pe-3 text-left font-normal">
                      <Link to={rentInstallmentPath(row.leaseId, row.id)} className="hover:underline">
                        <strong className="block break-words">{leaseTenantName(row, t)}</strong>
                        <span className="text-foreground/70">
                          {t('longRentOverview.overdue.rentOf', { property: row.propertyName, month: monthName(row.periodStart.slice(0, 7), i18n.language, false) })}
                        </span>
                      </Link>
                    </th>
                    <td className="py-2 pe-3 text-end font-semibold tabular-nums">
                      {formatCurrency(balance.residual, row.currency)}
                      {balance.paid > 0 && <small className="block font-normal text-foreground/70">{t('leaseDesk.received', { amount: formatCurrency(balance.paid, row.currency) })}</small>}
                    </td>
                    <td className="py-2 pe-3 text-danger-foreground">
                      {row.daysOverdue ? t('longRentOverview.overdue.lateBy', { count: row.daysOverdue }) : t('longRentOverview.overdue.late')}
                    </td>
                    <td className="py-2 text-end">{actionsOf(row, balance.residual)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {recording && <RecordRentPaymentDialog row={recording} onClose={() => setRecording(undefined)} />}
      {reminding && (
        <RentReminderDialog
          key={reminding.id}
          row={reminding}
          onlinePaymentsAvailable={register.data?.onlinePaymentsAvailable ?? false}
          intervalHours={register.data?.reminderIntervalHours ?? 24}
          onClose={() => setReminding(undefined)}
        />
      )}
    </PlainSection>
  );
}
