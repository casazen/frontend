import type { SettingsGroup } from '@/config/route-manifest';

export const AGENCY_SETTINGS_PATH = '/app/account/settings';
export const categoryHref = (group: SettingsGroup) => AGENCY_SETTINGS_PATH + '?category=' + group;

export function agencySettingsHref(path: string) {
  if (path.startsWith(AGENCY_SETTINGS_PATH + '?')) return path;
  return path + (path.includes('?') ? '&' : '?') + 'from=agency-settings';
}
