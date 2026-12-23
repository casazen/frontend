import { TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { SectionTitle } from './components/section-title';
import { SeoGenerateButton } from './components/seo-generate-button';
import { SeoTopComuniWidget } from './components/seo-top-comuni-widget';
import { SignupAttributionsTable } from './components/signup-attributions-table';

export function MarketingPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const isPhone = useMediaQuery(PHONE_QUERY);
  // On a computer it is a tab of «SEO e contenuti» and shares its head; the bar of a phone says which tab it is.
  const sharesHead = flags.staffConsole && !isPhone;

  return (
    <div className="space-y-5 max-md:space-y-3" data-testid="marketing-page">
      <PageHeader
        crumbs={flags.staffConsole ? [] : undefined}
        title={t(sharesHead ? 'admin.seo.title' : 'admin.marketing.title')}
        description={t(sharesHead ? 'admin.seo.description' : 'admin.marketing.description')}
        action={sharesHead ? <SeoGenerateButton /> : undefined}
      />

      <Alert variant="info" className="p-3" data-testid="marketing-scope-notice">{t('admin.marketing.scopeNotice')}</Alert>

      <PanelSection testId="marketing-attributions" title={<SectionTitle icon={TrendingUp}>{t('admin.marketing.attributions.title')}</SectionTitle>}>
        <p className="text-[13px]">{t('admin.marketing.attributions.description')}</p>
        <SignupAttributionsTable />
      </PanelSection>

      <SeoTopComuniWidget />
    </div>
  );
}
