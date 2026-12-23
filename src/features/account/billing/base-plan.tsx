import { BaseRate } from './current-offer';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BillingApi } from '@/api/billing.api';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { PlainSection } from '@/components/shared/calm';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { BILLING_SUBSCRIPTION_QUERY_KEY, useBillingSubscription, useRefreshPlanAfterPayment } from '@/queries/use-billing';
import { CHECKOUT_CONFIRM_POLL_MS, CHECKOUT_CONFIRM_TIMEOUT_MS, redirectToStripe } from '@/features/billing/billing-utils';
import { baseCost } from '@/site/site-estimate';
import { EXTRA_HOME, formatEuro, SITE_PLANS } from '@/site/site-pricing';
import type { BillingSubscription } from '@/types';
import type { PlanUsage } from './account-billing-model';
import { PlanFigures } from './plan-figures';

export function BasePlan({ subscription, usage, editable, onReactivate }: {
  subscription: BillingSubscription;
  usage: PlanUsage;
  editable: boolean;
  onReactivate?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const refresh = useRefreshPlanAfterPayment();
  const agency = subscription.planTier === 'Agency';
  const plan = agency ? 'agency' : 'host';
  const current = subscription.roomQuantity ?? 0;
  const min = Math.max(1, subscription.billablePropertyCount ?? 0);
  const [value, setValue] = useState(String(current));
  const [open, setOpen] = useState(false);
  const count = Number(value);
  const valid = Number.isSafeInteger(count) && count >= min && count <= 10000;
  const euro = (amount: number) => formatEuro(amount, i18n.language);
  const mutation = useMutation({
    mutationFn: () => BillingApi.changeBaseProperties({
      quantity: count, previousQuantity: current, planTier: subscription.planTier,
      unitPriceMonthly: agency ? SITE_PLANS[0].monthly : EXTRA_HOME,
    }),
    onSuccess: result => {
      setOpen(false);
      if (result.status === 'payment_required') {
        redirectToStripe(result.paymentUrl);
        return;
      }
      void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
      refresh();
    },
    onError: () => void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY }),
  });
  const waiting = mutation.data?.status === 'processing' && count !== current;
  useBillingSubscription({
    enabled: waiting,
    pollInterval: () => Date.now() - mutation.submittedAt < CHECKOUT_CONFIRM_TIMEOUT_MS ? CHECKOUT_CONFIRM_POLL_MS : false,
  });
  const total = baseCost(plan, current);
  const estimate = valid ? baseCost(plan, count) : null;
  const difference = estimate !== null && total !== null ? estimate - total : null;
  return (
    <PlainSection title={`${t(`site.pricing.${plan}`)} · ${t('accountBilling.plan.kicker')}`} data-testid="account-billing-base-plan">
      <PlanFigures subscription={subscription} usage={usage} fee={total === null ? undefined : t('accountBilling.plan.feeMonthly', { price: euro(total) })} />
      <BaseRate agency={agency} />
      {onReactivate ? <Button onClick={onReactivate}>{t('commercial.resumePayment')}</Button> : <>
        {total != null && <p className="font-medium">{t('commercial.currentBase', { count: current, price: euro(total) })}</p>}
        {editable && <div className="space-y-3 border-t pt-3.5">
          <label className="block text-sm font-medium">
            {t('commercial.propertySlots')}
            <Input type="number" inputMode="numeric" min={min} max={10000} step={1} required className="mt-1 max-w-48"
              value={value} onChange={event => setValue(event.target.value)} disabled={mutation.isPending || waiting} />
          </label>
          <p className="text-sm text-muted-foreground">{t('commercial.minimumSlots', { count: min })}</p>
          {count !== current && estimate !== null && (
            <div className="space-y-1 border-y py-3 text-sm tabular-nums" aria-live="polite">
              <strong>{t('planView.estimate', { amount: euro(estimate) })}</strong>
              {difference !== null && <p>{t('planView.change', { amount: (difference > 0 ? '+' : '') + euro(difference) })}</p>}
              <p className="text-muted-foreground">{t('planView.sim')}</p>
            </div>
          )}
          {waiting ? <Button variant="outline" onClick={() => void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY })}>
            {t('commercial.checkPayment')}
          </Button> : <Button disabled={estimate === null || current === count} onClick={() => setOpen(true)}>{t('commercial.changeSlots')}</Button>}
          {open && <ConfirmationDialog open onOpenChange={setOpen} title={t('commercial.changeSlots')}
            description={t('commercial.confirmSlots', { count, price: euro(baseCost(plan, count) ?? 0) })}
            confirmLabel={t('commercial.changeSlots')} confirmDisabled={!valid} isLoading={mutation.isPending}
            onConfirm={() => mutation.mutateAsync().then(() => undefined)}>
            {mutation.isError && <p role="alert">{getProblemMessage(mutation.error, t) ?? t('commercial.failed')}</p>}
          </ConfirmationDialog>}
        </div>}
      </>}
    </PlainSection>
  );
}
