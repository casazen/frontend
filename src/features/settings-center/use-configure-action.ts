import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import type { PageHeaderMenuAction } from '@/components/layout/page-header-actions';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { canManageSettings } from './settings-access';
import type { SettingsSectionId } from './settings-catalog';

/**
 * «Configura» on a work page: the settings of its section live only in Impostazioni (the product owner, 2026-12-19), which only the
 * agency admin opens, so the action is there only for that admin and only with the unified navigation.
 */
export function useConfigureAction(section: SettingsSectionId, testId: string): PageHeaderMenuAction | undefined {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const hasPermission = useContext(WorkspaceContext)?.hasPermission;
  if (!flags.unifiedNavigation || !hasPermission || !canManageSettings(hasPermission)) return undefined;
  return { label: t('settingsCenter.configure'), icon: Settings2, to: `${SETTINGS_ROOT}/${section}`, testId };
}
