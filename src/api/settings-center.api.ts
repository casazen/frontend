import type { SettingsSections } from '@/types/settings-center.types';
import { ApiClient } from './client';

export const settingsCenterApi = {
  sections: () => ApiClient.get<SettingsSections>('/settings/sections'),
};
