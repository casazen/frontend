import { useTranslation } from 'react-i18next';
import { sitePageById } from '@/site/site-pages';

export function SeoProductLink() {
  const { t } = useTranslation();
  return (
    <p className="my-5">
      <a className="font-semibold underline underline-offset-4" href={sitePageById('shortRent').path}>
        {t('publicSeo.pmsLink')}
      </a>
    </p>
  );
}
