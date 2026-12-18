import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { BiometricSettingsCard } from '@/features/settings/components/biometric-settings-card';

export function IdentitySettingsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6" data-testid="settings-identity">
      <PageHeader title={t('settingsCenter.pages.guests_identity.title')} description={t('settingsCenter.pages.guests_identity.description')} />
      <BiometricSettingsCard />
    </div>
  );
}
