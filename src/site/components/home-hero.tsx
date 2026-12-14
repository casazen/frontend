import { ArrowDown, ArrowRight, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { INTEGRATION_GROUPS } from '../integrations-catalog';
import { formatEuro, SITE_PLANS } from '../site-pricing';
import { ModuleDirectory, ModuleMap } from './product-modules';
import { useModulePreview } from './use-module-preview';

const starter = SITE_PLANS.find(plan => plan.id === 'starter')!;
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
            <h2>{t('site.overview.title')} <em>{t('site.overview.accent')}</em></h2>
            <p>{t('site.overview.intro')}</p>
            <div className="cz-overview-actions">
              <a href="#moduli">{t('site.overview.explore')}<ArrowDown aria-hidden="true" /></a>
              <a href="#prezzi">{t('site.ai.hero.ctaPrices')}<ArrowRight aria-hidden="true" /></a>
            </div>
            <p className="cz-overview-price">
              {t('site.overview.from')} <strong>{t('site.overview.monthly', { price: formatEuro(starter.monthly, i18n.language) })}</strong>
              {' '}{t('site.overview.vat')} <span>{t('site.overview.limit', { properties: starter.properties })}</span>
              <br />{t('site.overview.tiers')}
            </p>
            <a className="cz-saving-link" href="#calcolatore">
              <Sparkles aria-hidden="true" size={17} />{t('site.calc.link')}
            </a>
          </div>
          <ModuleMap link={preview.link} />
        </div>
      </section>
      <ModuleDirectory preview={preview} />
      <section id="integrazioni" className="cz-overview-portals">
        <h2>{t('site.overview.channels')}</h2>
        <ul>
          {channels.map(({ name, logo }) => (
            <li key={name}><img src={logo} alt={name} /></li>
          ))}
        </ul>
      </section>
    </>
  );
}
