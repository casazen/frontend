import type { i18n as I18n } from 'i18next';
import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { TravelPage } from './components/travel-page';
import { DestinationGuide } from './components/destination-guide';
import { AiPmsPage } from './components/ai-pms-page';
import { ChannelManagerPage } from './components/channel-manager-page';
import { SiteLayout } from './components/site-layout';
import { LongRentPage, ShortRentPage } from './components/rent-pages';
import { AboutPage, FeaturesPage, HomePage, SuppliersPage } from './components/site-pages-content';
import type { SiteLegal } from './site-config';
import type { SitePageId } from './site-pages';

export interface SiteAppProps {
  page: SitePageId;
  i18n: I18n;
  legal: SiteLegal;
  year: number;
  showLogin?: boolean;
  locale?: 'it' | 'en';
}

function PageContent({ page, legal }: { page: SitePageId; legal: SiteLegal }) {
  switch (page) {
    case 'home':
      return <HomePage legal={legal} />;
    case 'aiPms':
      return <AiPmsPage legal={legal} />;
    case 'channels':
      return <ChannelManagerPage legal={legal} />;
    case 'shortRent':
      return <ShortRentPage legal={legal} />;
    case 'longRent':
      return <LongRentPage legal={legal} />;
    case 'features':
      return <FeaturesPage legal={legal} />;
    case 'suppliers':
      return <SuppliersPage legal={legal} />;
    case 'destinations':
    case 'lake':
      return <DestinationGuide lake={page === 'lake'} />;
    case 'ticino':
    case 'lugano':
    case 'locarno':
    case 'bellinzona':
    case 'ticinoTax':
    case 'hostTools':
      return <TravelPage page={page} />;
    case 'about':
      return <AboutPage legal={legal} />;
  }
}

export function SiteApp({ page, i18n, legal, year, showLogin = true, locale }: SiteAppProps) {
  // The static HTML is Italian: another stored language is applied only once hydration has committed, never during it.
  useEffect(() => {
    if (!locale || locale === i18n.language) return;
    document.documentElement.lang = locale;
    void i18n.changeLanguage(locale);
  }, [i18n, locale]);

  return (
    <I18nextProvider i18n={i18n}>
      <SiteLayout current={page} legal={legal} year={year} showLogin={showLogin}>
        <PageContent page={page} legal={legal} />
      </SiteLayout>
    </I18nextProvider>
  );
}
