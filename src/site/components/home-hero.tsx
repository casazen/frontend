import { ArrowDown, Calculator } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { INTEGRATION_GROUPS } from '../integrations-catalog';
import { EXTRA_HOME, formatEuro, SITE_PLANS } from '../site-pricing';
import { ModuleDirectory, ModuleMap } from './product-modules';
import { useModulePreview } from './use-module-preview';

const host = SITE_PLANS.find(plan => plan.id === 'host')!;
const ota = INTEGRATION_GROUPS.find(group => group.id === 'ota')!;
const channels = ['Airbnb', 'Booking.com', 'Vrbo', 'Expedia', 'Agoda'].map(name =>
  ota.entries.find(entry => entry.name === name)!,
);

export function HomeHero() {
  const { t, i18n } = useTranslation();
  const preview = useModulePreview();
  return (
    <>
      <section id="gestionale" data-cz-hero className="cz-overview">
        <div className="cz-overview-inner">
          <div className="cz-overview-copy">
            <h1>{t('site.overview.title')} <em>{t('site.overview.accent')}</em></h1>
            <p>{t('site.overview.intro')}</p>
            <div className="cz-overview-actions">
              <a href="#moduli">{t('site.overview.explore')}<ArrowDown aria-hidden="true" /></a>
              <a href="#calcolatore" className="cz-saving-link"><Calculator aria-hidden="true" />{t('site.overview.calculate')}</a>
            </div>
            <p className="cz-overview-price">
              {t('site.overview.from')} <a href="#prezzi">{t('site.overview.monthly', { price: formatEuro(host.monthly, i18n.language) })}</a>
              {' '}{t('site.overview.vat')} <span>{t('site.overview.limit', { price: formatEuro(EXTRA_HOME, i18n.language) })}</span>
              <br />{t('site.overview.tiers')}
            </p>
          </div>
          <ModuleMap link={preview.link} />
        </div>
      </section>
      <section id="integrazioni" className="cz-overview-portals">
        <h2>{t('site.overview.channels')}</h2>
        <ul>
          {channels.map(({ name, logo }) => (
            <li key={name}><img src={logo} alt={name} /></li>
          ))}
        </ul>
      </section>
      <ModuleDirectory preview={preview} />
    </>
  );
}
