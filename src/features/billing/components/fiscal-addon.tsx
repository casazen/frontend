import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import axios from '@/lib/axios';
import { MODULES } from '@/site/site-pricing';
import { redirectToStripe } from '../billing-utils';

interface Offer {
  priceMonthly: number;
  includesVat: boolean;
  perUnit: boolean;
  version: string;
}

export function FiscalAddon({ supplier = true, onActivated }: { supplier?: boolean; onActivated: () => void }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const path = supplier ? '/supplier/billing/fiscal-addon' : '/billing/fiscal-addon';
  const [confirm, setConfirm] = useState<string>();
  const [waiting, setWaiting] = useState(() => new URLSearchParams(window.location.search).get('checkout') === 'success');
  const refresh = useRef(onActivated);
  useEffect(() => { refresh.current = onActivated; }, [onActivated]);
  const query = useQuery({
    queryKey: ['billing', 'fiscal-addon', path],
    queryFn: async () => (await axios.get<{ offer: Offer | null }>(path)).data.offer,
    retry: false,
    refetchOnMount: 'always',
  });
  const activation = useMutation({
    mutationFn: async (version: string) => {
      const { data } = await axios.post<{ url: string | null }>(path, { version });
      if (data.url) redirectToStripe(data.url);
      else setWaiting(true);
    },
    onSettled: () => setConfirm(undefined),
    onError: () => { void query.refetch(); },
  });

  // An accepted update or a return URL never grants access. Refresh until the subscription webhook arrives.
  useEffect(() => {
    if (!waiting) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      refresh.current();
      void client.invalidateQueries({ queryKey: ['billing', 'subscription'] });
      if (++attempts >= 10) {
        setWaiting(false);
        void client.invalidateQueries({ queryKey: ['billing', 'fiscal-addon', path] });
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [waiting, client, path]);

  if (waiting) return <p role="status">{t('fiscalAddon.waiting')}</p>;
  if (query.isPending) return <p role="status">{t('fiscalAddon.loading')}</p>;
  const offer = query.data;
  if (!offer || query.isError) return <p>{t('fiscalAddon.unavailable')}</p>;
  const formatter = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  const price = formatter.format(offer.priceMonthly);
  const listed = offer.priceMonthly === MODULES.sdi.monthly && !offer.perUnit && !offer.includesVat;
  return (
    <div className="space-y-2">
      <p className="font-medium">
        {listed ? t('sdiQuota.monthly', { price, included: MODULES.sdi.included }) : t(offer.perUnit ? 'fiscalAddon.perUnit' : 'fiscalAddon.monthly', { price })}
        {' · '}{t(offer.includesVat ? 'fiscalAddon.included' : 'fiscalAddon.excluded')}
      </p>
      {listed && <p>{t('sdiQuota.offer', { count: MODULES.sdi.included, price: formatter.format(MODULES.sdi.refill) })}</p>}
      {confirm === offer.version ? (
        <>
          <p>{t(supplier ? 'fiscalAddon.checkout' : 'fiscalAddon.charge')}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={activation.isPending} onClick={() => activation.mutate(offer.version)}>{t('fiscalAddon.confirm')}</Button>
            <Button type="button" variant="outline" disabled={activation.isPending} onClick={() => setConfirm(undefined)}>{t('fiscalAddon.cancel')}</Button>
          </div>
        </>
      ) : <Button type="button" onClick={() => setConfirm(offer.version)}>{t('fiscalAddon.buy')}</Button>}
      {activation.isError && <p role="alert">{t('fiscalAddon.error')}</p>}
    </div>
  );
}
