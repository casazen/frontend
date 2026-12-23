import { BiometricSettingsCard } from '@/features/settings/components/biometric-settings-card';

export function IdentitySettingsPage() {
  return (
    <div className="space-y-6" data-testid="settings-identity">
      <BiometricSettingsCard />
    </div>
  );
}
