import { ApiClient } from './client';

/** One section of `GET /api/settings/sections` (agency admin only, flag `UnifiedNavigation`): `toComplete` holds codes, never which property. */
export interface SettingsSectionStatus {
  key: string;
  module: string | null;
  state: string | number;
  toComplete: string[];
  canEdit: boolean;
}

export interface SettingsSectionsStatus {
  isBillingAdmin: boolean;
  sections: SettingsSectionStatus[];
}

export const settingsSectionsApi = {
  list: () => ApiClient.get<SettingsSectionsStatus>('/settings/sections'),
};
