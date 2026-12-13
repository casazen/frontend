import { ArrowRight, CalendarDays, Check, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { trackTour } from '@/lib/guided-demo/events';
import { tourEntry } from '@/lib/guided-demo/session';
import { INTEGRATION_GROUPS } from '../integrations-catalog';
import { formatEuro, SITE_PLANS } from '../site-pricing';
import { useTilt } from './use-tilt';

const starter = SITE_PLANS.find(plan => plan.id === 'starter')!;
const ota = INTEGRATION_GROUPS.find(group => group.id === 'ota')!;
const channels = ['Airbnb', 'Booking.com', 'Vrbo', 'Expedia', 'Agoda'].map(name =>
  ota.entries.find(entry => entry.name === name)!,
);

function VillaScene() {
  const { t } = useTranslation();
  const scene = useTilt<HTMLDivElement>(12);
  return (
    <div ref={scene} className="cz-villa" aria-hidden="true">
      <img src="/site/villa.webp" width="1260" height="945" fetchPriority="high" alt="" />
      <div className="cz-villa-layer">
        <div className="cz-villa-card cz-villa-booking">
          <span className="cz-villa-icon"><CalendarDays /></span>
          <div>
            <strong>{t('site.overview.booking')}</strong>
            <span>{t('site.overview.stay')}</span>
          </div>
        </div>
        <div className="cz-villa-card cz-villa-checkin">
          <span className="cz-villa-icon"><Check strokeWidth={3} /></span>
          <strong>{t('site.overview.checkin')}</strong>
        </div>
      </div>
    </div>
  );
}

export function HomeHero() {
  const { t, i18n } = useTranslation();
  return (
    <>
      <section data-cz-hero className="cz-overview">
        <div className="cz-overview-inner">
          <div className="cz-overview-copy">
            <h1>{t('site.overview.title')} <em>{t('site.overview.accent')}</em></h1>
            <p>{t('site.overview.intro')}</p>
            <div className="cz-overview-actions">
              <a href="#prezzi">{t('site.ai.hero.ctaPrices')}<ArrowRight aria-hidden="true" /></a>
              <a href={tourEntry('short')} onClick={() => trackTour('demo_enter', 'short')}>
                <Play aria-hidden="true" />{t('site.reach.cta.demo')}
              </a>
            </div>
            <p className="cz-overview-price">
              {t('site.overview.from')} <strong>{t('site.overview.monthly', { price: formatEuro(starter.monthly, i18n.language) })}</strong>
              {' '}{t('site.overview.vat')} <span>{t('site.overview.limit', { properties: starter.properties })}</span>
            </p>
          </div>
          <VillaScene />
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
    </>
  );
}
