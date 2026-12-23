import { useState, type FormEvent } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { RecordPaymentForm } from '@/features/payments/components/record-payment-form';
import { RECORDABLE_METHODS } from '@/features/payments/lib/record-payment';
import { getProblemMessage } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { useCollectBookingCharge } from '@/queries/use-booking-workspace';
import { useRecordTouristTaxPaidAtProperty } from '@/queries/use-checkin-wizard';
import type { GuestDue } from './guest-dues';

export function dueName(t: TFunction, due: GuestDue): string {
  return due.kind === 'charge' ? due.name : t(`bookingWorkspace.record.${due.kind}`);
}

/** «Registra incasso»: what the guest paid outside CasaZen, for one of the things still due. */
export function RecordCollectionDialog({ bookingId, currency, dues, open, onOpenChange }: {
  bookingId: string; currency: string; dues: readonly GuestDue[]; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(null);
  const due = dues.find((item) => item.id === chosen) ?? dues[0];
  const close = () => {
    setChosen(null);
    onOpenChange(false);
  };
  return (
    <Dialog open={open && due !== undefined} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('payment.record.title')}</DialogTitle>
          <DialogDescription>{t('payment.record.description')}</DialogDescription>
        </DialogHeader>
        {dues.length > 1 && due && (
          <Field label={t('bookingWorkspace.payments.item')}>
            <Select value={due.id} onChange={(event) => setChosen(event.target.value)} data-testid="record-collection-item">
              {dues.map((item) => <option key={item.id} value={item.id}>{dueName(t, item)} · {formatCurrency(item.amount, currency)}</option>)}
            </Select>
          </Field>
        )}
        {due?.kind === 'stay' && (
          <RecordPaymentForm options={[{ id: bookingId, label: '', balance: due.amount, currency }]} fixedBookingId={bookingId} onRecorded={close} onCancel={close} />
        )}
        {due && due.kind !== 'stay' && <SingleDueForm key={due.id} bookingId={bookingId} currency={currency} due={due} onDone={close} />}
      </DialogContent>
    </Dialog>
  );
}

function SingleDueForm({ bookingId, currency, due, onDone }: { bookingId: string; currency: string; due: Exclude<GuestDue, { kind: 'stay' }>; onDone: () => void }) {
  const { t } = useTranslation();
  const collect = useCollectBookingCharge(bookingId);
  const tax = useRecordTouristTaxPaidAtProperty(bookingId);
  const today = todayInRome();
  const [method, setMethod] = useState<(typeof RECORDABLE_METHODS)[number]>('CashOnArrival');
  const [receivedOn, setReceivedOn] = useState(today);
  const pending = collect.isPending || tax.isPending;
  const error = collect.error ?? tax.error;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (due.kind === 'tax') tax.mutate(undefined, { onSuccess: onDone });
    else collect.mutate({ chargeId: due.id, method, receivedOn }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="record-collection-form">
      <p className="flex justify-between gap-3 border-y py-3 text-base font-semibold"><span>{dueName(t, due)}</span><span className="tabular-nums">{formatCurrency(due.amount, currency)}</span></p>
      {due.kind === 'tax' ? <p className="text-sm text-muted-foreground">{t('bookingWorkspace.record.taxHelp')}</p> : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('bookingWorkspace.record.method')}>
            <Select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
              {RECORDABLE_METHODS.map((value) => <option key={value} value={value}>{t(`payment.create.methods.${value}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('bookingWorkspace.payments.date')}>
            <Input type="date" max={today} required value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} />
          </Field>
        </div>
      )}
      {error && <Alert variant="danger">{getProblemMessage(error, t) ?? t('payment.create.failed')}</Alert>}
      <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={onDone}>{t('common.cancel')}</Button>
        <Button type="submit" loading={pending}>{t('bookingWorkspace.recordPayment')}</Button>
      </div>
    </form>
  );
}
