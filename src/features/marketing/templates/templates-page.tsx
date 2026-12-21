import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutTemplate } from 'lucide-react';
import type { MarketingTemplate } from '@/api/marketing-templates.api';
import { PageHeader } from '@/components/layout/page-header';
import { CampaignWizard } from '../campaign-wizard';
import { TemplateGallery } from './template-gallery';
import { useTemplateManagement } from './use-template-management';

export function TemplatesPage() {
  const { t } = useTranslation();
  const { language, setLanguage, manage, dialogs } = useTemplateManagement();
  const [using, setUsing] = useState<MarketingTemplate | null>(null);

  return (
    <div className="min-w-0 space-y-4" data-testid="templates-page">
      <PageHeader icon={LayoutTemplate} title={t('marketingTemplates.dialog.title')} description={t('marketingTemplates.dialog.description')} />
      <TemplateGallery language={language} onLanguageChange={setLanguage} onUse={setUsing} manage={manage} />
      <CampaignWizard
        open={using !== null}
        onOpenChange={(open) => {
          if (!open) setUsing(null);
        }}
        initialTemplate={using ?? undefined}
      />
      {dialogs}
    </div>
  );
}
