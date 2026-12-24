import { useContext } from 'react';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

/** Impostazioni › Operatività e fornitori › Fornitori fidati, for who may change them. */
export function useSuppliersSettingsPath(): string | null {
  const { flags } = useFeatureFlags();
  const can = useContext(WorkspaceContext)?.hasPermission;
  return flags.unifiedNavigation && can && canManageSettings(can) ? `${SETTINGS_ROOT}/operations/suppliers` : null;
}
