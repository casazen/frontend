import { useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { FIELD_COLUMNS } from '@/components/layout/page-columns';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { useCreatePayment } from '@/queries/use-payments';
import { newIdempotencyKey, RECORDABLE_METHODS } from '../lib/record-payment';
import { paymentFormSchema, type PaymentFormValues } from '../schemas/payment.schema';

export interface RecordPaymentOption {
  id: string;
  label: string;
  balance: number | null;
  currency: string;
}

interface RecordPaymentFormProps {
  options: readonly RecordPaymentOption[];
  fixedBookingId?: string;
  initialBookingId?: string;
  onRecorded: () => void;
  onCancel: () => void;
}

/**
 * The form that records a payment the host received outside CasaZen (SR-06b): how much, how (cash or bank transfer) and on which day.
 * The server decides whether it can be recorded (never more than is left to collect, never on a cancelled booking or one from a
 * portal) and says why when it cannot: that reason is shown under the form. The key that makes the record happen once is kept until
 * the record goes through, so sending the same form twice (a double click, a retry after a lost answer) is not recording it twice.
 */
export function RecordPaymentForm({ options, fixedBookingId, initialBookingId, onRecorded, onCancel }: RecordPaymentFormProps) {
  const { t } = useTranslation();
  const createPayment = useCreatePayment();
  const keyRef = useRef(newIdempotencyKey());
  const today = todayInRome();
  const startBookingId = fixedBookingId ?? initialBookingId ?? '';
  const startBalance = options.find((option) => option.id === startBookingId)?.balance ?? null;

  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: { bookingId: startBookingId, receivedOn: today, amount: startBalance !== null && startBalance > 0 ? startBalance : undefined },
  });

  const selectedId = useWatch({ control, name: 'bookingId' });
  const selected = options.find((option) => option.id === selectedId);
  const balance = selected?.balance ?? null;
  const currency = selected?.currency;

  const offerTheBalance = (bookingId: string) => {
    const left = options.find((option) => option.id === bookingId)?.balance ?? null;
    const typed = getValues('amount');
    if (left !== null && left > 0 && (typed === undefined || Number.isNaN(typed))) setValue('amount', left);
  };

  const onSubmit = async (values: PaymentFormValues) => {
    try {
      await createPayment.mutateAsync({
        bookingId: values.bookingId,
        amount: values.amount,
        method: values.method,
        receivedOn: values.receivedOn,
        description: values.description?.trim() || undefined,
        idempotencyKey: keyRef.current,
      });
    } catch {
      return;
    }
    keyRef.current = newIdempotencyKey();
    onRecorded();
  };

  return (
    <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate className="@container space-y-4">
      <div className={cn(FIELD_COLUMNS, 'gap-y-4')}>
        <div className="min-w-0 space-y-4">
          {fixedBookingId ? (
            <input type="hidden" {...register('bookingId')} />
          ) : (
            <Field id="bookingId" label={t('payment.create.booking')} error={errors.bookingId}>
              <Select {...register('bookingId', { onChange: (event) => offerTheBalance(event.target.value) })}>
                <option value="">{t('payment.create.selectBooking')}</option>
                {options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {balance !== null ? (
            <p className="border-y py-3 text-base font-semibold tabular-nums" role="status" data-testid="record-payment-balance">
              {t('payment.create.balance', { amount: formatCurrency(balance, currency) })}
            </p>
          ) : null}

          <div className="grid gap-4 @xl:grid-cols-2">
            <Field id="amount" label={t('payment.create.amount')} error={errors.amount}>
              <Input type="number" step="0.01" inputMode="decimal" {...register('amount', { valueAsNumber: true })} placeholder={t('payment.create.amountPlaceholder')} />
            </Field>

            <Field id="receivedOn" label={t('payment.create.receivedOn')} error={errors.receivedOn}>
              <Input type="date" max={today} {...register('receivedOn')} />
            </Field>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <Field id="method" label={t('payment.create.paymentMethod')} error={errors.method}>
            <Select {...register('method')}>
              <option value="">{t('payment.create.selectMethod')}</option>
              {RECORDABLE_METHODS.map((value) => (
                <option key={value} value={value}>
                  {t(`payment.create.methods.${value}`)}
                </option>
              ))}
            </Select>
          </Field>

          <Field id="description" label={t('payment.create.note')} optional>
            <Textarea {...register('description')} placeholder={t('payment.create.descriptionPlaceholder')} rows={3} maxLength={1000} />
          </Field>
        </div>
      </div>

      {createPayment.isError ? (
        <Alert variant="danger" data-testid="record-payment-error">
          {getProblemMessage(createPayment.error, t) ?? t('payment.create.failed')}
        </Alert>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('payment.create.cancel')}
        </Button>
        <Button type="submit" loading={createPayment.isPending}>
          {createPayment.isPending ? t('payment.create.creating') : t('payment.create.create')}
        </Button>
      </div>
    </form>
  );
}
