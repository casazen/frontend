import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { sdiQuotaApi } from '@/api/sdi-quota.api';
import { Button } from '@/components/ui/button';
import type { SdiQuota } from '@/types/billing.types';
import { redirectToStripe } from '../billing-utils';

const key = (supplier: boolean) => ['billing', 'sdi-quota', supplier ? 'supplier' : 'host'] as const;

export function SdiQuotaPanel({ supplier }: { supplier: boolean }) {
  const { t } = useTranslation();
  const quota = useQuery({
    queryKey: key(supplier),
    queryFn: () => sdiQuotaApi.read(supplier),
    refetchOnMount: 'always',
    retry: false,
  });
  if (quota.isPending) return <p role="status">{t('fiscalAddon.loading')}</p>;
  if (quota.isError || !quota.data) return <p role="alert">{t('sdiQuota.load')} <Button type="button" variant="outline" size="sm" onClick={() => void quota.refetch()}>{t('sdiQuota.refresh')}</Button></p>;
  return <SdiBalance key={quota.data.period} quota={quota.data} supplier={supplier} />;
}

export function SdiBalance({ quota, supplier = false }: { quota: SdiQuota; supplier?: boolean }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [outcome] = useState(() => new URLSearchParams(window.location.search).get('sdi_topup'));
  const [confirm, setConfirm] = useState(false);
  const request = useRef<string | null>(null);
  const tax = t(quota.includesVat ? 'fiscalAddon.included' : 'fiscalAddon.excluded');
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  const month = new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(quota.period + 'T00:00:00Z'));
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: key(supplier) }),
    client.invalidateQueries({ queryKey: ['billing', 'addon-usage'] }),
  ]);
  const checkout = useMutation({
    mutationFn: async () => {
      request.current ??= crypto.randomUUID();
      const result = await sdiQuotaApi.topUp(supplier, quota.period, request.current);
      if (new URL(result.url).origin !== 'https://checkout.stripe.com') throw new Error('Invalid Stripe Checkout URL');
      redirectToStripe(result.url);
    },
    retry: false,
    onError: () => { void refresh(); },
  });

  // Stripe can redirect before the webhook. Only server data changes the balance.
  useEffect(() => {
    if (outcome !== 'success') return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      void client.invalidateQueries({ queryKey: key(supplier) });
      if (!supplier) void client.invalidateQueries({ queryKey: ['billing', 'addon-usage'] });
      if (++attempts >= 10) window.clearInterval(timer);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [client, outcome, supplier]);

  const buy = t('sdiQuota.reload', { count: quota.topUpSize, price: money.format(quota.topUpCents / 100) });
  return (
    <section className="space-y-2 text-sm" data-testid="addon-usage-sdi">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold">{t('sdiQuota.title')} · {month}</h3>
        <span>{t(quota.active ? 'sdiQuota.active' : 'sdiQuota.inactive')}</span>
      </div>
      {supplier && quota.priceMonthly === 0
        ? <p>{t('supplierPlan.included', { count: quota.included })}</p>
        : <p>{t('sdiQuota.monthly', { price: money.format(quota.priceMonthly), included: quota.included })} · {tax}</p>}
      <p>{t('sdiQuota.used', { sent: quota.sent, received: quota.received })} · {t('sdiQuota.credits', { credits: quota.topUpCredits })}</p>
      <p className="font-semibold" aria-live="polite">{t('sdiQuota.available', { remaining: quota.remaining })}</p>
      {quota.active && quota.remaining === 0 && <p role="status">{t('sdiQuota.empty')}</p>}
      {quota.excess > 0 && <p>{t('sdiQuota.excess', { excess: quota.excess })}</p>}
      <p className="text-muted-foreground">{t('sdiQuota.scope')}</p>
      {outcome === 'success' && <p role="status">{t('sdiQuota.updating')}</p>}
      {outcome === 'cancel' && <p role="status">{t('sdiQuota.canceled')}</p>}
      {quota.active && quota.canTopUp && quota.topUpSize > 0 && quota.topUpCents > 0 ? (
        confirm ? (
          <div className="space-y-2">
            <p>{buy} · {tax}</p>
            <p>{t('sdiQuota.confirm')}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={checkout.isPending || checkout.isSuccess} onClick={() => checkout.mutate()}>{t('fiscalAddon.confirm')}</Button>
              <Button type="button" variant="outline" disabled={checkout.isPending} onClick={() => setConfirm(false)}>{t('fiscalAddon.cancel')}</Button>
            </div>
          </div>
        ) : <Button type="button" variant="outline" className="h-auto whitespace-normal" onClick={() => setConfirm(true)}>{buy} · {tax}</Button>
      ) : quota.active ? <p>{t('sdiQuota.unavailable')}</p> : null}
      {checkout.isError && <p role="alert">{t('sdiQuota.failed')}</p>}
      <Button type="button" size="sm" variant="ghost" onClick={() => void refresh()}>{t('sdiQuota.refresh')}</Button>
    </section>
  );
}
