import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supplierPlanApi } from '@/api/supplier-plan.api';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/shared/error-state';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { redirectToStripe } from '@/features/billing/billing-utils';
import { useSupplierPlan, supplierPlanKey } from '@/queries/supplier/use-plan';
import { workspaceSdiKey } from '@/queries/use-workspace-sdi';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { MODULES, formatEuro } from '@/site/site-pricing';
import { SUPPLIER_PLANS, monthlySupplierPrice } from '@/site/supplier-pricing';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { SubscriptionPaymentPanel } from '@/features/billing/payments/subscription-payment-panel';

type Choice = { tier: typeof SUPPLIER_PLANS[number]; ai: boolean; requestId: string };

export function SupplierPlanPanel() {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const plan = useSupplierPlan();
  const inAppPayments = useFeatureFlags().flags.subscriptionInAppPayments;
  const [ai, setAi] = useState(false);
  const [choice, setChoice] = useState<Choice>();
  const [outcome, setOutcome] = useState(() => new URLSearchParams(window.location.search).get('plan_checkout'));
  const checkout = useMutation({
    mutationFn: async (body: Parameters<typeof supplierPlanApi.checkout>[0]) => {
      const { url } = await supplierPlanApi.checkout(body);
      if (!['https://checkout.stripe.com', 'https://billing.stripe.com'].includes(new URL(url).origin)) throw new Error('Invalid Stripe URL');
      redirectToStripe(url);
    },
    retry: false,
    onSettled: () => setChoice(undefined),
  });

  // Even a successful redirect cannot unlock paid tools. Poll the server for the signed webhook result.
  useEffect(() => {
    if (outcome !== 'success') return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      void client.invalidateQueries({ queryKey: supplierPlanKey });
      void client.invalidateQueries({ queryKey: delegationKey(true) });
      void client.invalidateQueries({ queryKey: workspaceSdiKey(true) });
      void client.invalidateQueries({ queryKey: ['billing', 'sdi-module', true] });
      if (++attempts >= 10) setOutcome(null);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [client, outcome]);

  if (plan.isPending) return <p role="status">{t('fiscalAddon.loading')}</p>;
  if (plan.isError || !plan.data) return <ErrorState title={t('supplierPlan.error')} error={plan.error} onRetry={() => void plan.refetch()} />;
  const current = plan.data;
  const money = (value: number) => formatEuro(value, i18n.language);
  const enabled = current.canCheckout && !current.canManage && outcome !== 'success';
  return (
    <section className="space-y-5 text-sm" aria-label={t('site.suppliers.planDetails.title')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t('supplierPlan.current')} · {current.plan}{current.ai && <> · {t('supplierPlan.aiActive')}</>}</h2>
        <Button type="button" variant="outline" size="sm" loading={plan.isFetching} onClick={() => void plan.refetch()}>{t('supplierPlan.refresh')}</Button>
      </div>
      {current.sdiLimit > 0 && <p>{t('supplierPlan.included', { count: current.sdiLimit })}</p>}
      {outcome === 'success' && !current.canManage && <p role="status">{t('supplierPlan.waiting')}</p>}
      {outcome === 'cancel' && <p role="status">{t('supplierPlan.cancel')}</p>}
      {checkout.isError && <p role="alert">{t('supplierPlan.failed')}</p>}
      {inAppPayments && <SubscriptionPaymentPanel scope="supplier"
        reveal={new URLSearchParams(window.location.search).get('section') === 'payment'}
        portal={current.canManage ? { open: () => checkout.mutate({ plan: current.plan, ai: current.ai, requestId: crypto.randomUUID() }), pending: checkout.isPending } : undefined} />}
      {current.canManage && !inAppPayments && (
        <Button type="button" loading={checkout.isPending} onClick={() => checkout.mutate({ plan: current.plan, ai: current.ai, requestId: crypto.randomUUID() })}>
          {t('supplierPlan.manage')}
        </Button>
      )}
      {!current.canManage && !current.canCheckout && <p>{t('supplierPlan.locked')}</p>}
      <p>{t('site.suppliers.planDetails.vat')}</p>
      {enabled && (
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={ai} onChange={event => setAi(event.target.checked)} />
          {t('supplierPlan.ai', { price: money(MODULES.ai.monthly) })}
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {SUPPLIER_PLANS.map(tier => (
          <article className="flex flex-col gap-3 rounded-xl border p-4" key={tier.id}>
            <h3 className="text-base font-semibold">{tier.id}</h3>
            <p className="font-medium tabular-nums">{t('site.suppliers.planDetails.monthly', { price: money(monthlySupplierPrice(tier, enabled ? ai : current.ai)) })}</p>
            <p className="grow">{t(`site.suppliers.planDetails.${tier.id}`)}</p>
            {tier.id !== 'Free' && enabled && (
              <Button type="button" variant="outline" disabled={checkout.isPending} onClick={() => setChoice({ tier, ai, requestId: crypto.randomUUID() })}>
                {t('supplierPlan.choose', { plan: tier.id })}
              </Button>
            )}
          </article>
        ))}
      </div>
      <p>{t('site.suppliers.planDetails.terms')}</p>
      <p>{t('site.suppliers.planDetails.usage', { ai: money(MODULES.ai.monthly), refill: money(MODULES.ai.refill), sdi: money(MODULES.sdi.refill) })}</p>
      {choice && enabled && <ConfirmationDialog open onOpenChange={open => { if (!open) setChoice(undefined); }}
        title={t('supplierPlan.choose', { plan: choice.tier.id })}
        description={t('supplierPlan.checkout', { plan: choice.tier.id + (choice.ai ? ' + AI' : ''), price: money(monthlySupplierPrice(choice.tier, choice.ai)) })}
        confirmLabel={t('supplierPlan.proceed')} isLoading={checkout.isPending}
        onConfirm={() => checkout.mutate({ plan: choice.tier.id, ai: choice.ai, requestId: choice.requestId })} />}
    </section>
  );
}
