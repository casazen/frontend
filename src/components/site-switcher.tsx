import { PanelsTopLeft, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SEARCH_PATH } from '@/site/site-pages';
import './site-switcher.css';

export function SiteSwitcher({ active }: { active: 'management' | 'stays' }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('site.reach.nav.areas')} className="cz-switcher">
      <a href="/" aria-current={active === 'management' ? 'location' : undefined}>
        <PanelsTopLeft aria-hidden="true" size={16} />{t('site.reach.nav.management')}
      </a>
      <a href={SEARCH_PATH} aria-current={active === 'stays' ? 'location' : undefined}>
        <Search aria-hidden="true" size={16} />{t('site.reach.nav.search')}
      </a>
    </nav>
  );
}
