import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { BookingLabelChip } from '@/features/bookings/components/booking-label-chip';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { useBookingLabels, useDeleteBookingLabel, useSaveBookingLabel } from '@/queries/use-booking-labels';
import type { BookingLabelWithCount } from '@/types/booking-label.types';
import { SettingsTable } from '../components/settings-table';

const NAME_MAX = 30;
const COLORS = [
  { id: 'amber', value: '#b45309' },
  { id: 'blue', value: '#1f4fa8' },
  { id: 'violet', value: '#5b33b0' },
  { id: 'green', value: '#166534' },
] as const;
const BOOKING_STATUSES = ['Pending', 'Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled'] as const;

export function BookingLabelsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const labels = useBookingLabels();
  const [editing, setEditing] = useState<BookingLabelWithCount | 'new' | null>(null);
  const [deleting, setDeleting] = useState<BookingLabelWithCount | null>(null);

  return (
    <div className="space-y-4" data-testid="settings-booking-labels">
      <SettingsCard title={t('bookingLabels.title')} description={t('bookingLabels.hint')}>
        {labels.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : labels.isError || !labels.data ? (
          <ErrorState title={t('bookingLabels.loadError')} error={labels.error} onRetry={() => void labels.refetch()} />
        ) : labels.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('bookingLabels.none')}</p>
        ) : (
          <SettingsTable
            label={t('bookingLabels.title')}
            rows={labels.data}
            rowKey={(label) => label.id}
            columns={[
              { id: 'label', label: t('bookingLabels.columns.label'), render: (label) => <BookingLabelChip label={label} /> },
              { id: 'count', label: t('bookingLabels.columns.count'), render: (label) => label.bookingCount },
              ...(canWrite
                ? [{
                  id: 'actions',
                  label: <span className="sr-only">{t('bookingLabels.columns.actions')}</span>,
                  bare: true,
                  className: 'md:text-end',
                  render: (label: BookingLabelWithCount) => (
                    <span className="inline-flex gap-2">
                      <Button variant="outline" size="sm" aria-label={t('bookingLabels.editAria', { name: label.name })} onClick={() => setEditing(label)}>{t('settingsCenter.groups.edit')}</Button>
                      <Button variant="ghost" size="sm" aria-label={t('bookingLabels.deleteAria', { name: label.name })} onClick={() => setDeleting(label)}>{t('settingsCenter.groups.delete')}</Button>
                    </span>
                  ),
                }]
                : []),
            ]}
          />
        )}
        {canWrite && labels.isSuccess && (
          <Button variant="outline" onClick={() => setEditing('new')} data-testid="booking-label-new"><Plus aria-hidden="true" />{t('bookingLabels.new')}</Button>
        )}
      </SettingsCard>
      <SettingsCard title={t('bookingLabels.statusesTitle')} description={t('bookingLabels.statusesHint')}>
        <ul className="flex flex-wrap gap-2">
          {BOOKING_STATUSES.map((status) => <li key={status}><StatusBadge kind="booking" status={status} /></li>)}
        </ul>
      </SettingsCard>
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-md">
          {editing !== null && <LabelForm label={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
      <DeleteLabel label={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

function LabelForm({ label, onDone }: { label?: BookingLabelWithCount; onDone: () => void }) {
  const { t } = useTranslation();
  const colorsId = useId();
  const save = useSaveBookingLabel();
  const [name, setName] = useState(label?.name ?? '');
  const [color, setColor] = useState<string>(label?.color ?? COLORS[0].value);
  const [submitted, setSubmitted] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;
    save.mutate({ id: label?.id, body: { name: name.trim(), color } }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate data-testid="booking-label-form">
      <DialogHeader>
        <DialogTitle>{t(label ? 'bookingLabels.edit' : 'bookingLabels.new')}</DialogTitle>
        <DialogDescription>{t('bookingLabels.hint')}</DialogDescription>
      </DialogHeader>
      <Field label={t('bookingLabels.name')} hint={t('bookingLabels.nameHint', { max: NAME_MAX })} error={submitted && !name.trim() ? t('bookingLabels.nameRequired') : undefined}>
        <Input value={name} maxLength={NAME_MAX} onChange={(event) => setName(event.target.value)} autoFocus />
      </Field>
      <div role="radiogroup" aria-labelledby={colorsId} className="space-y-2">
        <span id={colorsId} className="text-sm font-medium">{t('settingsCenter.groups.color')}</span>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((option) => (
            <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <input type="radio" name="booking-label-color" className="sr-only" checked={color.toLowerCase() === option.value} onChange={() => setColor(option.value)} />
              <span aria-hidden="true" className="size-3 rounded-full" style={{ backgroundColor: option.value }} />
              {t(`bookingLabels.colors.${option.id}`)}
            </label>
          ))}
        </div>
      </div>
      {save.isError && <Alert variant="danger">{getProblemMessage(save.error, t) ?? t('orgSettings.saveFailed')}</Alert>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t('common.cancel')}</Button>
        <Button type="submit" loading={save.isPending}>{t('propertySheet.save.save')}</Button>
      </DialogFooter>
    </form>
  );
}

function DeleteLabel({ label, onClose }: { label: BookingLabelWithCount | null; onClose: () => void }) {
  const { t } = useTranslation();
  const remove = useDeleteBookingLabel();
  return (
    <ConfirmationDialog
      open={label !== null}
      onOpenChange={(open) => { if (!open) { remove.reset(); onClose(); } }}
      title={t('bookingLabels.deleteTitle', { name: label?.name })}
      description={t('bookingLabels.deleteHint', { count: label?.bookingCount ?? 0 })}
      confirmLabel={t('settingsCenter.groups.delete')}
      variant="destructive"
      isLoading={remove.isPending}
      onConfirm={() => { if (label) remove.mutate(label.id, { onSuccess: onClose }); }}
    >
      {remove.isError && <Alert variant="danger">{getProblemMessage(remove.error, t) ?? t('orgSettings.saveFailed')}</Alert>}
    </ConfirmationDialog>
  );
}
