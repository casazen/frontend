import { trackAction } from '@/lib/seo-actions';
import { useTranslation } from 'react-i18next';
import { sitePageById } from '@/site/site-pages';

export function SeoProductLink() {
  const { t } = useTranslation();
  return (
    <p className="my-5">
      <a onClick={() => trackAction('guide_to_pms')} className="font-semibold underline underline-offset-4" href={sitePageById('shortRent').path}>
        {t('publicSeo.pmsLink')}
      </a>
    </p>
  );
}
