import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { OrganizationSettings } from '@/features/settings/organization/organization-settings-page';

export function AgencyDetailsPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  return (
    <div className="space-y-6" data-testid="settings-agency-details">
      <PageHeader title={t('settingsCenter.pages.agency.title')} description={t('orgSettings.description')} />
      <div className={FOCUS_COLUMN}>
        <OrganizationSettings showSiteAppearanceLink saveBar={flags.unifiedNavigation} />
      </div>
    </div>
  );
}
