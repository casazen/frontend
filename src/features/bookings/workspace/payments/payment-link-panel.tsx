import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Copy, Link2, Lock, Send } from 'lucide-react';
import { toast } from 'sonner';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useSeePlanPath } from '@/features/settings-center/use-see-plan-path';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { formatCurrency } from '@/lib/utils';
import { useBookingPaymentLink, useBookingTaxLink, useShareBookingCharge } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import { amountInputText, parseAmount } from './amount-input';
import type { GuestDue } from './guest-dues';
import { PaymentPanel } from './payment-panel';
import { dueName } from './record-collection-dialog';

const LINK_ERRORS: Record<string, string> = { payment_link_amount_invalid: 'amount', payment_link_unavailable: 'unavailable' };

export function PaymentLinkPanel({ booking, currency, dues }: { booking: Booking; currency: string; dues: readonly GuestDue[] }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const directBooking = useCommercialModule('direct-booking');
  const seePlan = useSeePlanPath();
  const [chosen, setChosen] = useState<string | null>(null);
  // An extra and the tourist tax are paid in the guest's own portal; the balance of the stay has a payment page of its own.
  const payable = dues.filter((due) => due.kind === 'stay' || (flags.guestPortal && (due.kind === 'charge' ? due.addedByHost : due.online && flags.touristTaxOnlinePayment)));
  const due = payable.find((item) => item.id === chosen) ?? payable[0];
  if (!hasPermission('short-rent', 'payment.write') || !due) return null;

  if (!directBooking) {
    return (
      <PaymentPanel id="booking-link" dashed icon={Link2} title={t('bookingWorkspace.paymentLink.title')} action={<StatusPill tone="neutral" icon={Lock}>{t('settingsCenter.notIncluded.badge')}</StatusPill>}>
        <p className="text-sm text-muted-foreground">{t('bookingWorkspace.paymentLink.notIncluded')}</p>
        <Link className="inline-block text-sm font-medium text-primary-text underline-offset-4 hover:underline" to={seePlan}>{t('settingsCenter.notIncluded.seePlan')}</Link>
      </PaymentPanel>
    );
  }

  return (
    <PaymentPanel id="booking-link" icon={Link2} title={t('bookingWorkspace.paymentLink.title')}>
      <p className="text-sm text-muted-foreground">{t('bookingWorkspace.paymentLink.help')}</p>
      {payable.length > 1 && (
        <Field label={t('bookingWorkspace.payments.item')}>
          <Select value={due.id} onChange={(event) => setChosen(event.target.value)}>
            {payable.map((item) => <option key={item.id} value={item.id}>{dueName(t, item)}</option>)}
          </Select>
        </Field>
      )}
      <PaymentLinkForm key={`${due.id}-${due.amount}`} booking={booking} currency={currency} due={due} />
    </PaymentPanel>
  );
}

function PaymentLinkForm({ booking, currency, due }: { booking: Booking; currency: string; due: GuestDue }) {
  const { t } = useTranslation();
  const stayLink = useBookingPaymentLink(booking.id);
  const chargeLink = useShareBookingCharge(booking.id);
  const taxLink = useBookingTaxLink(booking.id);
  const whole = due.kind === 'stay';
  const [amountText, setAmountText] = useState(amountInputText(due.amount));
  const [description, setDescription] = useState(whole ? '' : dueName(t, due));
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState<boolean | null>(null);
  const parsed = parseAmount(amountText);
  const invalid = whole && (parsed === null || parsed > due.amount);

  const create = async (send: boolean) => {
    if (invalid) return;
    setError(null);
    setSending(send);
    try {
      const result = due.kind === 'stay'
        ? await stayLink.mutateAsync({ amount: parsed, description: description.trim() || null, send }).then((link) => ({ url: link.paymentLinkUrl, sent: link.emailSent }))
        : due.kind === 'charge' ? await chargeLink.mutateAsync({ chargeId: due.id, send }) : await taxLink.mutateAsync(send);
      setUrl(result.url);
      toast.success(result.sent ? t('bookingWorkspace.paymentLink.sent') : t('bookingWorkspace.paymentLink.created'));
      if (send && !result.sent) setError(t('bookingWorkspace.paymentLink.errors.notSent'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      setError(code && LINK_ERRORS[code] ? t(`bookingWorkspace.paymentLink.errors.${LINK_ERRORS[code]}`)
        : (!whole && getProblemMessage(failure, t)) || t('bookingWorkspace.paymentLink.errors.generic'));
    } finally {
      setSending(null);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void create(true);
  };

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="booking-payment-link">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('bookingWorkspace.paymentLink.amount')} error={invalid ? t('bookingWorkspace.paymentLink.errors.amountMax', { max: formatCurrency(due.amount, currency) }) : undefined}>
          <Input inputMode="decimal" readOnly={!whole} value={amountText} onChange={(event) => setAmountText(event.target.value)} />
        </Field>
        <Field label={t('bookingWorkspace.paymentLink.description')} optional={whole}>
          <Input value={description} readOnly={!whole} maxLength={120} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-2 sm:flex sm:flex-wrap">
        <Button type="submit" className="max-sm:min-h-11" loading={sending === true} disabled={sending !== null || invalid}><Send aria-hidden="true" className="size-4 sm:hidden" />{t('bookingWorkspace.paymentLink.createAndSend')}</Button>
        <Button type="button" variant="outline" className="max-sm:min-h-11" loading={sending === false} disabled={sending !== null || invalid} onClick={() => void create(false)}><Link2 aria-hidden="true" className="size-4 sm:hidden" />{t('bookingWorkspace.paymentLink.createOnly')}</Button>
      </div>
      {url && (
        <p className="flex flex-wrap items-center gap-2 break-all text-sm">
          <span className="font-mono">{url}</span>
          <Button type="button" variant="ghost" size="icon" className="size-8 pointer-coarse:size-11" aria-label={t('bookingWorkspace.paymentLink.copy')}
            onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success(t('bookingWorkspace.paymentLink.copied')), () => toast.error(t('bookingWorkspace.copyFailed')))}>
            <Copy aria-hidden="true" className="size-3.5" />
          </Button>
        </p>
      )}
    </form>
  );
}
