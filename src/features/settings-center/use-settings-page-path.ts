import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { canManageSettings } from './settings-access';
import { findSettingsPage, settingsPagePath, type SettingsSectionId } from './settings-catalog';
import { settingsPageState } from './use-settings-center';

/** The address of a page of Impostazioni for a link from a work page, or `null` for who cannot open it. */
export function useSettingsPagePath(section: SettingsSectionId, slug: string): string | null {
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const profile = useCommercialProfile();
  const page = findSettingsPage(section, slug);
  if (!page || !flags.unifiedNavigation || !canManageSettings(hasPermission)) return null;
  return settingsPageState(page, { contexts, hasPermission, flags, profile }) === 'available' ? settingsPagePath(page) : null;
}
