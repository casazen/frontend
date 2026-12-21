import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { PropertySetupSelection } from '@/features/onboarding/components/guest-portal-setup';
import { HOUSE_GUIDE_STEPS } from '@/features/onboarding/components/guest-portal-steps';

export function HouseGuideSettingsPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  return (
    <AppShell>
      <div className="workspace-page space-y-5" data-testid="house-guide-settings-page">
        <PageHeader title={t('houseGuideSettings.title')} description={t('houseGuideSettings.description')} crumbs="auto" />
        <PropertySetupSelection
          initialPropertyId={params.get('propertyId') ?? undefined}
          initialStep="guide"
          focusField={params.get('field') ?? undefined}
          visibleSteps={HOUSE_GUIDE_STEPS}
        />
      </div>
    </AppShell>
  );
}
