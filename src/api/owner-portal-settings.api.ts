import type { OwnerPortalSettings, OwnerPortalVisibility } from '@/types/owner-portal-settings.types';
import { ApiClient } from './client';

const PATH = '/orgs/me/owner-portal';

export const ownerPortalSettingsApi = {
  get: () => ApiClient.get<OwnerPortalSettings>(PATH),
  save: (body: OwnerPortalVisibility) => ApiClient.put<OwnerPortalSettings>(PATH, body),
};
