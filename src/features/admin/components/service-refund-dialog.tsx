import { useId, useState } from 'react';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { AdminServicePaymentDetail, AdminServicePaymentRefund } from '@/api/admin-service-payments.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { centsToInput, parseEuros } from '@/features/supplier/services/lib/service-money';
import { exactMoney } from '@/lib/exact-money';
import { getProblemMessage } from '@/lib/api-errors';
import { useRefundServicePayment } from '@/queries/use-admin-service-payments';
import { refundLimits } from '../lib/service-payment';

const REASON_MAX = 500;

/** Gives money back to who paid. The amount is written, then said again in full before it goes: `again` is a refund Stripe refused, sent with the same amount. */
export function ServiceRefundDialog({ detail, again, onClose }: { detail: AdminServicePaymentDetail; again?: AdminServicePaymentRefund; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const ids = useId();
  const { payment } = detail;
  const limits = refundLimits(detail);
  const refund = useRefundServicePayment(payment.id);
  const separator = i18n.language.startsWith('en') ? '.' : ',';
  const money = (cents: number) => exactMoney(cents, i18n.language, payment.currency);

  const startsKeeping = (limits.keepingCommission ?? 0) > 0 && (!again || again.amountCents <= (limits.keepingCommission ?? 0));
  const [keepCommission, setKeepCommission] = useState(startsKeeping);
  const max = keepCommission ? (limits.keepingCommission ?? limits.all) : limits.all;
  const [amount, setAmount] = useState(centsToInput(again?.amountCents ?? max, separator));
  const [reason, setReason] = useState(again ? (again.reason ?? t('admin.servicePayments.refund.againReason')) : '');
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(again !== undefined);
  const { cents } = parseEuros(amount);
  const problem = cents === null || cents < 1 ? 'invalid' : cents > max ? 'tooMuch' : null;
  const payer = payment.payerName?.trim() || t('admin.servicePayments.refund.payer');

  const send = () => {
    if (problem || cents === null) return;
    refund.mutate({ amountCents: cents, reason: reason.trim() || null, keepCommission }, {
      onSuccess: (result) => {
        const options = { amount: money(result.amountCents) };
        if (result.status === 'Succeeded') toast.success(t('admin.servicePayments.refund.succeeded', options));
        else if (result.status === 'Pending' || result.status === 'RequiresAction') toast.info(t('admin.servicePayments.refund.pending', options));
        else toast.error(t('admin.servicePayments.refund.refused', options));
        onClose();
      },
      onError: (error) => {
        // Without an answer the refund may have gone out: sending it again could give the money back twice.
        const unknown = !isAxiosError(error) || !error.response || error.response.status >= 500;
        toast.error(unknown ? t('admin.servicePayments.refund.unknown') : (getProblemMessage(error, t) ?? t('admin.servicePayments.refund.error')));
        if (unknown) onClose();
        else setConfirming(false);
      },
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !refund.isPending && onClose()}>
      <DialogContent data-testid="service-refund-dialog">
        <DialogHeader>
          <DialogTitle>{confirming ? t('admin.servicePayments.refund.confirmTitle', { amount: money(cents ?? 0) }) : t('admin.servicePayments.refund.title')}</DialogTitle>
          <DialogDescription>
            {confirming ? t('admin.servicePayments.refund.confirmText', { amount: money(cents ?? 0), payer, supplier: payment.supplierName }) : t('admin.servicePayments.refund.description', { payer })}
          </DialogDescription>
        </DialogHeader>
        {confirming ? (
          problem ? <Alert variant="danger">{t(`admin.servicePayments.refund.${problem}`, { max: money(max) })}</Alert> : null
        ) : (
          <div className="space-y-4">
            {limits.keepingCommission !== null && limits.keepingCommission > 0 ? (
              <div className="flex min-h-11 items-center gap-3">
                <Checkbox id={`${ids}-keep`} checked={keepCommission} onCheckedChange={(checked) => {
                  const next = checked === true;
                  setKeepCommission(next);
                  setAmount(centsToInput(next ? limits.keepingCommission : limits.all, separator));
                }} />
                <Label htmlFor={`${ids}-keep`}>{t('admin.servicePayments.refund.keepCommission')}</Label>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-amount`}>{t('admin.servicePayments.refund.amount', { currency: payment.currency })}</Label>
              <Input id={`${ids}-amount`} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)}
                aria-describedby={`${ids}-hint`} aria-invalid={tried && problem ? true : undefined} data-testid="service-refund-amount" />
              <p id={`${ids}-hint`} className={tried && problem ? 'text-sm text-destructive' : 'text-xs text-muted-foreground'} role={tried && problem ? 'alert' : undefined}>
                {t(`admin.servicePayments.refund.${tried && problem ? problem : 'max'}`, { max: money(max) })}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-reason`}>{t('admin.servicePayments.refund.reason')}</Label>
              <Textarea id={`${ids}-reason`} value={reason} maxLength={REASON_MAX} onChange={(event) => setReason(event.target.value)} />
            </div>
          </div>
        )}
        <DialogFooter>
          {confirming && !again ? (
            <Button variant="outline" disabled={refund.isPending} onClick={() => setConfirming(false)}>{t('admin.servicePayments.refund.back')}</Button>
          ) : (
            <Button variant="outline" disabled={refund.isPending} onClick={onClose}>{t('admin.servicePayments.refund.cancel')}</Button>
          )}
          {confirming ? (
            <Button variant="ink" loading={refund.isPending} disabled={problem !== null || refund.isPending} onClick={send} data-testid="service-refund-send">
              {t('admin.servicePayments.refund.send', { amount: money(cents ?? 0) })}
            </Button>
          ) : (
            <Button variant="ink" onClick={() => { setTried(true); if (!problem) setConfirming(true); }} data-testid="service-refund-continue">{t('admin.servicePayments.refund.continue')}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
