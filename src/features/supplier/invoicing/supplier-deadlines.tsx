import { formatDocumentAmount } from '@/features/fiscal/documents/document-model';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supplierPlanApi, type Deadline } from '@/api/supplier-plan.api';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatRomeDateTime, formatStayDate, todayInRome } from '@/lib/stay-dates';

export function SupplierDeadlines() {
  const plan = useSupplierPlan();
  return plan.data?.business && !plan.isError ? <PaymentCalendar /> : null;
}

function PaymentCalendar() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState(() => todayInRome().slice(0, 7));
  const [selected, setSelected] = useState<Deadline>();
  const list = useQuery({
    queryKey: ['supplier', 'deadlines', month],
    queryFn: () => supplierPlanApi.deadlines(month),
    retry: false,
  });
  const report = useMutation({ mutationFn: supplierPlanApi.report });
  const reminder = useMutation({
    mutationFn: supplierPlanApi.remind,
    retry: false,
    onSettled: async () => { setSelected(undefined); await list.refetch(); },
  });
  return (
    <PlainSection title={t('supplierPlan.deadlines')}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">{t('supplierPlan.period')}
          <Input type="month" value={month} disabled={reminder.isPending || report.isPending} onChange={(event) => {
            if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) return;
            setMonth(event.target.value);
            report.reset();
            reminder.reset();
          }} />
        </label>
        <Button type="button" variant="outline" loading={report.isPending} onClick={() => report.mutate(month)}>{t('supplierPlan.report')}</Button>
      </div>
      {(report.isError || reminder.isError) && <p role="alert">{t('supplierPlan.error')}</p>}
      {reminder.isSuccess && <p role="status">{t('supplierPlan.queued')}</p>}
      {list.isPending ? <p role="status">{t('supplierPlan.loading')}</p> : list.isError ? (
        <ErrorState title={t('supplierPlan.error')} error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? <p>{t('supplierPlan.empty')}</p> : (
        <ul className="divide-y text-sm">
          {list.data.items.map(item => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="space-y-1">
                <p className="font-medium">{item.title} · {formatDocumentAmount(item.amountCents / 100, item.currency, i18n.language)}</p>
                <p>{formatStayDate(item.dueDate, i18n.language)} · {t([`supplierPlan.states.${item.status}`, 'supplierPlan.states.Other'])}</p>
                {item.overdue && <p className="text-destructive">{t('supplierPlan.overdue')}</p>}
                {item.lastReminderAt && <p>{t('supplierPlan.last', { date: formatRomeDateTime(item.lastReminderAt, i18n.language) })}</p>}
              </div>
              {item.canRemind && <Button type="button" variant="outline" size="sm" disabled={reminder.isPending || (reminder.isSuccess && reminder.variables === item.id)} onClick={() => setSelected(item)}>{t('supplierPlan.remind')}</Button>}
            </li>
          ))}
        </ul>
      )}
      {selected && <ConfirmationDialog open onOpenChange={open => { if (!open) setSelected(undefined); }}
        title={t('supplierPlan.remind')} description={t('supplierPlan.reminder', { title: selected.title })}
        confirmLabel={t('supplierPlan.remind')} isLoading={reminder.isPending} onConfirm={() => reminder.mutate(selected.id)} />}
    </PlainSection>
  );
}
