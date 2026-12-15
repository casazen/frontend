import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { sdiModuleApi } from '@/api/sdi-module.api';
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
  const orderId = JSON.stringify([offer?.issuerProfileId, kind, offer?.version, offer?.monthlyPrice, offer?.topUpPrice]);
  const canBuy = !!(offer?.available && offer.version && offer.issuerProfileId && !query.isError && !waiting
    && (!issuerProfileId || issuerProfileId === offer.issuerProfileId));
  const activation = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!offer?.issuerProfileId || !canBuy || confirm !== orderId) throw new Error();
      const { url } = await sdiModuleApi.checkout(supplier, { issuerProfileId: offer.issuerProfileId, version: offer.version, kind });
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
  const monthly = t('fiscalAddon.monthly', { price: formatEuro(offer.monthlyPrice, i18n.language), documents: offer.monthlyDocuments });
  const refill = t('fiscalAddon.refill', { price: formatEuro(offer.topUpPrice, i18n.language), documents: offer.topUpDocuments });
  const action = t(offer.active ? 'fiscalAddon.topUp' : 'fiscalAddon.buy');
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <p className="font-semibold">{monthly}</p>
      <p>{refill}</p>
      {offer.sandbox && <Alert>{t('fiscalAddon.sandbox')}</Alert>}
      {waiting ? <p role="status">{t('fiscalAddon.waiting')}</p> : canBuy ? (
        <Button type="button" className="h-auto min-h-11 whitespace-normal" onClick={() => setConfirm(orderId)}>{action}</Button>
      ) : <p>{t('fiscalAddon.reasons.' + offer.reason, { defaultValue: t('fiscalAddon.unavailable') })}</p>}
      {activation.isError && <p role="alert" className="text-destructive">{t('fiscalAddon.error')}</p>}
      <ConfirmationDialog open={canBuy && confirm === orderId} onOpenChange={open => { if (!open) setConfirm(undefined); }}
        title={action} description={offer.active ? refill + ' ' + t('fiscalAddon.oneTime') : monthly + ' ' + t('fiscalAddon.checkout')}
        confirmLabel={t('fiscalAddon.confirm')} isLoading={activation.isPending} confirmDisabled={!canBuy}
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
