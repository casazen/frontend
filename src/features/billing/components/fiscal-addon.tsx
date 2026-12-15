import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { sdiModuleApi, type SdiModule, type SupplierSdiPlan } from '@/api/sdi-module.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { formatEuro } from '@/site/site-pricing';
import { redirectToStripe } from '../billing-utils';

interface Props {
  supplier?: boolean;
  issuerProfileId?: string | null;
  onActivated: () => void;
}

const supplierPlans: readonly SupplierSdiPlan[] = ['business', 'pro'];

export function FiscalAddon({ onActivated, supplier = false, issuerProfileId }: Props) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState<string>();
  const [waiting, setWaiting] = useState(() => new URLSearchParams(window.location.search).get(supplier ? 'checkout' : 'sdiCheckout') === 'success');
  const refresh = useRef(onActivated);
  useEffect(() => { refresh.current = onActivated; }, [onActivated]);
  const query = useQuery({
    queryKey: ['billing', 'sdi-module', supplier, issuerProfileId ?? null],
    queryFn: () => sdiModuleApi.offer(supplier, issuerProfileId),
    retry: false,
    refetchOnMount: 'always',
  });
  const offer = query.data;
  const kind = offer?.active ? 'topup' : 'subscription';
  const choosingPlan = supplier && kind === 'subscription';
  const options = choosingPlan ? supplierPlans.flatMap(code => {
    const plan = offer?.plans?.find(item => item.code === code);
    return plan && Number.isFinite(plan.monthlyPrice) && plan.monthlyPrice > 0
      && Number.isSafeInteger(plan.monthlyDocuments) && plan.monthlyDocuments > 0 ? [plan] : [];
  }) : [];
  const orderId = (plan?: SupplierSdiPlan) => JSON.stringify([
    supplier, offer?.issuerProfileId, kind, offer?.version, offer?.sandbox, offer?.monthlyPrice, offer?.monthlyDocuments,
    offer?.topUpPrice, offer?.topUpDocuments, plan, options.find(item => item.code === plan),
  ]);
  const selected = options.find(item => item.available && confirm === orderId(item.code));
  const canBuy = !!(offer?.available && offer.version && offer.issuerProfileId && !query.isError && !waiting
    && (!issuerProfileId || issuerProfileId === offer.issuerProfileId));
  const confirmed = canBuy && (choosingPlan ? !!selected : confirm === orderId());
  const activation = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!offer?.issuerProfileId || !confirmed) throw new Error();
      const { url } = await sdiModuleApi.checkout(supplier, {
        issuerProfileId: offer.issuerProfileId, version: offer.version, kind,
        ...(selected ? { plan: selected.code } : {}),
      });
      redirectToStripe(url);
    },
    onSettled: () => setConfirm(undefined),
    onError: () => { void query.refetch(); },
  });

  // Stripe can redirect before the webhook. Only the server can confirm a payment.
  useEffect(() => {
    if (!waiting) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      refresh.current();
      void client.invalidateQueries({ queryKey: ['billing', 'sdi-module', supplier] });
      void client.invalidateQueries({ queryKey: ['billing', 'subscription'] });
      if (++attempts >= 10) setWaiting(false);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [waiting, client, supplier]);

  if (query.isPending) return <p role="status">{t('fiscalAddon.loading')}</p>;
  if (!offer || query.isError) return <Alert variant="warning" action={
    <Button variant="outline" type="button" onClick={() => void query.refetch()}>{t('eInvoice.refresh')}</Button>
  }>{t('fiscalAddon.unavailable')}</Alert>;
  const monthly = (plan: Pick<SdiModule, 'monthlyPrice' | 'monthlyDocuments'>) =>
    t('fiscalAddon.monthly', { price: formatEuro(plan.monthlyPrice, i18n.language), documents: plan.monthlyDocuments });
  const activePlan = supplier && offer.active && supplierPlans.find(code => code === offer.activePlan);
  const planLabel = (plan: SupplierSdiPlan) => t('fiscalAddon.plan.' + plan);
  const chooseLabel = (plan: SupplierSdiPlan) => t('fiscalAddon.choosePlan', { plan: planLabel(plan) });
  const refill = t('fiscalAddon.refill', { price: formatEuro(offer.topUpPrice, i18n.language), documents: offer.topUpDocuments });
  const action = selected ? chooseLabel(selected.code) : t(offer.active ? 'fiscalAddon.topUp' : 'fiscalAddon.buy');
  const unavailable = !canBuy || (choosingPlan && !options.some(item => item.available));
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      {offer.sandbox && <Alert>{t('fiscalAddon.sandbox')}</Alert>}
      {choosingPlan ? (
        <>
          <p>{t('fiscalAddon.supplierPlans')}</p>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
            {options.map(plan => (
              <section key={plan.code} className="flex flex-col gap-2 rounded-xl border p-3" aria-label={planLabel(plan.code)}>
                <h3 className="font-semibold">{planLabel(plan.code)}</h3>
                <p className="grow">{monthly(plan)}</p>
                {canBuy && plan.available ? (
                  <Button type="button" className="h-auto min-h-11 whitespace-normal" onClick={() => setConfirm(orderId(plan.code))}>
                    {chooseLabel(plan.code)}
                  </Button>
                ) : canBuy && !unavailable && <p className="text-muted-foreground">{t('fiscalAddon.planUnavailable')}</p>}
              </section>
            ))}
          </div>
        </>
      ) : supplier && offer.active && !activePlan ? <p>{t('fiscalAddon.legacy')}</p> : (
        <>
          {activePlan && <p>{t('fiscalAddon.currentPlan', { plan: planLabel(activePlan) })}</p>}
          <p className="font-semibold">{monthly(offer)}</p>
        </>
      )}
      <p>{refill}</p>
      {waiting ? <p role="status">{t('fiscalAddon.waiting')}</p> : unavailable
        ? <p>{t('fiscalAddon.reasons.' + offer.reason, { defaultValue: t('fiscalAddon.unavailable') })}</p>
        : !choosingPlan && <Button type="button" className="h-auto min-h-11 whitespace-normal" onClick={() => setConfirm(orderId())}>{action}</Button>}
      {activation.isError && <p role="alert" className="text-destructive">{t('fiscalAddon.error')}</p>}
      <ConfirmationDialog open={confirmed} onOpenChange={open => { if (!open) setConfirm(undefined); }}
        title={action} description={offer.active ? refill + ' ' + t('fiscalAddon.oneTime') : monthly(selected ?? offer) + ' ' + t('fiscalAddon.checkout')}
        confirmLabel={t('fiscalAddon.confirm')} isLoading={activation.isPending} confirmDisabled={!confirmed}
        onConfirm={() => activation.mutateAsync()} />
    </div>
  );
}

export function SupplierBillingPortal() {
  const { t } = useTranslation();
  const portal = useMutation({
    retry: false, gcTime: 0,
    mutationFn: async () => {
      const { url } = await sdiModuleApi.supplierPortal();
      redirectToStripe(url);
    },
  });
  return (
    <div className="space-y-2">
      <Button type="button" className="h-auto min-h-11 whitespace-normal" variant="outline"
        loading={portal.isPending} onClick={() => portal.mutate()}>
        {t('fiscalAddon.manage')}
      </Button>
      {portal.isError && <p role="alert" className="text-sm text-destructive">{t('fiscalAddon.portalError')}</p>}
    </div>
  );
}
