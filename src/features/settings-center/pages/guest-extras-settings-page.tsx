import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { PropertySetupSelection } from '@/features/onboarding/components/guest-portal-setup';

const EXTRAS_STEP = ['extras'] as const;

export function GuestExtrasSettingsPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  return (
    <div className="space-y-6" data-testid="settings-guest-extras">
      <PageHeader title={t('settingsCenter.pages.guests_extras.title')} description={t('settingsCenter.extras.description')} />
      <PropertySetupSelection initialPropertyId={params.get('propertyId') ?? undefined} initialStep="extras" visibleSteps={EXTRAS_STEP} />
    </div>
  );
}
