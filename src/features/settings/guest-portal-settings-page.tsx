import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { PropertySetupSelection } from '@/features/onboarding/components/guest-portal-setup';
import { PORTAL_SETTINGS_STEPS } from '@/features/onboarding/components/guest-portal-steps';
import { houseGuidePath } from '@/features/properties/properties-paths';

export function GuestPortalSettingsPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  // Links saved before the guide moved to the settings of the property (`?step=guide`) still open it.
  if (params.get('step') === 'guide') return <Navigate replace to={houseGuidePath(params.get('propertyId'), params.get('field') ?? undefined)} />;
  return (
    <AppShell>
      <div className="workspace-page space-y-5">
        <PageHeader title={t('guestPortal.setup.title')} crumbs="auto" />
        <div className="max-w-4xl">
          <PropertySetupSelection
            initialPropertyId={params.get('propertyId') ?? undefined}
            initialStep={params.get('step') ?? undefined}
            focusField={params.get('field') ?? undefined}
            visibleSteps={PORTAL_SETTINGS_STEPS}
          />
        </div>
      </div>
    </AppShell>
  );
}
