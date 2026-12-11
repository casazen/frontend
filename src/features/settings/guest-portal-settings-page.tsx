import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { PropertySetupSelection } from '@/features/onboarding/components/guest-portal-setup';

export function GuestPortalSettingsPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  return (
    <AppShell>
      <div className="workspace-page space-y-5">
        <PageHeader title={t('guestPortal.setup.title')} crumbs="auto" />
        <div className="max-w-4xl has-[[data-setup-step=guide]]:max-w-none">
          <PropertySetupSelection
            initialPropertyId={params.get('propertyId') ?? undefined}
            initialStep={params.get('step') ?? undefined}
            focusField={params.get('field') ?? undefined}
          />
        </div>
      </div>
    </AppShell>
  );
}
