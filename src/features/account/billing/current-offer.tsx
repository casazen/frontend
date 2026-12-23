import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { BillingDisclosure } from './billing-disclosure';
import { EXTRA_HOME, formatEuro, MODULE_IDS, MODULES, SITE_PLANS } from '@/site/site-pricing';

export function BaseRate({ agency }: { agency: boolean }) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  return <p className="text-sm text-muted-foreground">{agency
    ? t('site.pricing.rateNote', { price: euro(SITE_PLANS[0].monthly) })
    : t('site.pricing.hostRate', { first: euro(SITE_PLANS[1].monthly), extra: euro(EXTRA_HOME) })}</p>;
}

// A contract on an older catalog cannot check out at today's prices until it is migrated.
export function CurrentOffer({ detailsRef }: { detailsRef: Ref<HTMLDetailsElement> }) {
  const { t, i18n } = useTranslation();
  return (
    <BillingDisclosure detailsRef={detailsRef} defaultOpen title={t('site.pricing.title')}>
        <ul className="divide-y rounded-md border">
          {SITE_PLANS.map(({ id }) => (
            <li key={id} className="px-3 py-2.5">
              <h3 className="text-sm font-semibold">{t(`site.pricing.${id}`)}</h3>
              <BaseRate agency={id === 'agency'} />
            </li>
          ))}
        </ul>
        <section>
          <h3 className="font-medium">{t('site.pricing.extras')}</h3>
          <ul className="divide-y text-sm">
            {MODULE_IDS.map(id => (
              <li key={id} className="py-2">
                <p>{t(`site.pricing.${id}`)}</p>
                <p className="text-muted-foreground">{t(id === 'ai' ? 'commercial.pricePerOrg' : 'commercial.pricePerVat',
                  { price: formatEuro(MODULES[id].monthly, i18n.language) })}</p>
              </li>
            ))}
          </ul>
        </section>
        <p className="text-sm text-muted-foreground">{t('commercial.taxNote')}</p>
    </BillingDisclosure>
  );
}
