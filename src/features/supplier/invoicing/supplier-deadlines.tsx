import { formatDocumentAmount } from '@/features/fiscal/documents/document-model';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supplierPlanApi, type Deadline } from '@/api/supplier-plan.api';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { Download } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { FilterRow, FiltersFields, FiltersItem, FiltersMenu, FiltersSection } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { formatRomeDateTime, formatStayDate, todayInRome } from '@/lib/stay-dates';

const currentMonth = () => todayInRome().slice(0, 7);

export function SupplierDeadlines() {
  const plan = useSupplierPlan();
  return plan.data?.business && !plan.isError ? <PaymentCalendar /> : null;
}

function PaymentCalendar() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState(currentMonth);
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
  const busy = reminder.isPending || report.isPending;
  const choose = (next: string) => {
    setMonth(next);
    report.reset();
    reminder.reset();
  };
  return (
    <PlainSection title={t('supplierPlan.deadlines')}>
      <FilterRow
        label={t('listView.filters.title')}
        start={<p className="text-sm font-medium first-letter:uppercase" data-testid="supplier-deadlines-month">{formatStayDate(`${month}-01`, i18n.language, { month: 'long', year: 'numeric' })}</p>}
        end={
          <FiltersMenu
            count={month === currentMonth() ? 0 : 1}
            onClear={month === currentMonth() || busy ? undefined : () => choose(currentMonth())}
            triggerTestId="supplier-deadlines-filters-button"
            panelTestId="supplier-deadlines-filters-panel"
          >
            <FiltersFields>
              <Field label={t('supplierPlan.period')}>
                <Input type="month" value={month} disabled={busy} onChange={(event) => {
                  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) choose(event.target.value);
                }} />
              </Field>
            </FiltersFields>
            <FiltersSection title={t('listView.filters.export')}>
              <FiltersItem icon={Download} disabled={report.isPending} onClick={() => report.mutate(month)}>{t('supplierPlan.report')}</FiltersItem>
            </FiltersSection>
          </FiltersMenu>
        }
      />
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
