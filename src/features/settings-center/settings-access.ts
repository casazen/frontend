import type { AppContextKey } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { NOTIFICATION_PREFERENCES_PATH } from '@/features/profile/notification-preferences-model';
import { profilePathForContext } from '@/lib/profile-path';
import { findSettingsPage } from './settings-catalog';

export const SETTINGS_MANAGE_PERMISSION = 'org.settings.manage';

/** The area whose shell frames Impostazioni: always the administration, where its menu entry is (the product owner, 2026-12-18). */
export const SETTINGS_FRAME_CONTEXT: AppContextKey = 'account';

/** Impostazioni is for the agency admin only: the same permission as its entry in the administration menu. */
export function canManageSettings(hasPermission: (context: AppContextKey, permission: string) => boolean): boolean {
  return hasPermission(SETTINGS_FRAME_CONTEXT, SETTINGS_MANAGE_PERMISSION);
}

/**
 * Where a user who is not the agency admin finds what an address of Impostazioni points to, or `null` when it has no other
 * place. Personal preferences and the pages that Impostazioni only gathers keep working from their own area.
 */
export function settingsPathOutsideHub(pathname: string, search: string, workArea: AppContextKey | null, available: readonly AppContextKey[]): string | null {
  const path = pathname.replace(/\/+$/, '');
  if (!path.startsWith(`${SETTINGS_ROOT}/`)) return null;
  const [first, second] = path.slice(SETTINGS_ROOT.length + 1).split('/').map(decodeURIComponent);
  if (first === 'me') {
    if (second === 'notifications' && available.includes('short-rent')) return NOTIFICATION_PREFERENCES_PATH;
    return profilePathForContext(workArea);
  }
  if (first === 'properties' && second) {
    return available.includes('short-rent') ? `/app/short-rent/properties/${encodeURIComponent(second)}/edit` : null;
  }
  const source = findSettingsPage(first, second)?.source;
  return source ? `${source}${search}` : null;
}
