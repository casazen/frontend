import { useTranslation } from 'react-i18next';
import { Share2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';

// A tab of «Ospiti e marketing» draws the section tabs through its PageHeader, so the page keeps the head while its content is built.
export function SocialPage() {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 space-y-6" data-testid="social-page">
      <PageHeader icon={Share2} title={t('nav.crmSocial')} />
    </div>
  );
}
