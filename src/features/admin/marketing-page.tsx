import { useTranslation } from 'react-i18next';
import { Info, TrendingUp } from 'lucide-react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SeoTopComuniWidget } from './components/seo-top-comuni-widget';
import { SignupAttributionsTable } from './components/signup-attributions-table';

export function MarketingPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();

  return (
    <div className="space-y-6" data-testid="marketing-page">
      <PageHeader
        title={t(flags.staffConsole ? 'admin.seo.title' : 'admin.marketing.title')}
        description={t(flags.staffConsole ? 'admin.seo.description' : 'admin.marketing.description')}
      />

      <SeoTopComuniWidget />

      <p className="flex items-start gap-3 rounded-lg bg-surface-2 px-4 py-3 text-sm text-muted-foreground" data-testid="marketing-scope-notice">
        <Info className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden />
        {t('admin.marketing.scopeNotice')}
      </p>

      <Card data-testid="marketing-attributions">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" aria-hidden />
            {t('admin.marketing.attributions.title')}
          </CardTitle>
          <CardDescription>{t('admin.marketing.attributions.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <SignupAttributionsTable />
        </CardContent>
      </Card>
    </div>
  );
}
