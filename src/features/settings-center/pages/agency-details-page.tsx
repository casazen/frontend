import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { OrganizationSettings } from '@/features/settings/organization/organization-settings-page';

export function AgencyDetailsPage() {
  const { flags } = useFeatureFlags();
  return (
    <div data-testid="settings-agency-details">
      <OrganizationSettings showSiteAppearanceLink saveBar={flags.unifiedNavigation} />
    </div>
  );
}
