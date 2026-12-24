import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { useAddBookingCharge } from '@/queries/use-booking-workspace';
import { parseAmount } from './amount-input';

const NAME_MAX = 120;
const AMOUNT_MAX = 10_000;

export function AddChargeDialog({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const add = useAddBookingCharge(bookingId);
  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [checked, setChecked] = useState(false);
  const amount = parseAmount(amountText);
  const nameError = checked && !name.trim() ? t('bookingWorkspace.charges.nameRequired') : undefined;
  const amountError = checked && (amount === null || amount > AMOUNT_MAX) ? t('bookingWorkspace.charges.amountInvalid') : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!name.trim() || amount === null || amount > AMOUNT_MAX) return;
    add.mutate({ name: name.trim(), amount }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('bookingWorkspace.charges.add')}</DialogTitle>
          <DialogDescription>{t('bookingWorkspace.charges.addText')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4" data-testid="booking-add-charge-form">
          <Field label={t('bookingWorkspace.payments.item')} error={nameError}>
            <Input value={name} maxLength={NAME_MAX} placeholder={t('bookingWorkspace.charges.namePlaceholder')} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label={t('bookingWorkspace.payments.amount')} error={amountError}>
            <Input inputMode="decimal" value={amountText} placeholder="0,00" onChange={(event) => setAmountText(event.target.value)} />
          </Field>
          {add.isError && <Alert variant="danger">{getProblemMessage(add.error, t) ?? t('bookingWorkspace.charges.addFailed')}</Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={add.isPending}>{t('bookingWorkspace.charges.add')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
