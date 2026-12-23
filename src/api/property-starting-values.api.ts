import type { BulkSettingsRequest, BulkSettingsResult, PropertyStartingFields, PropertyStartingPrices, PropertyStartingValues } from '@/types/property-starting-values.types';
import { ApiClient } from './client';

const DEFAULTS_PATH = '/orgs/me/property-defaults';

export const propertyStartingValuesApi = {
  get: () => ApiClient.get<PropertyStartingValues>(DEFAULTS_PATH),
  saveValues: (body: PropertyStartingFields) => ApiClient.put<PropertyStartingValues>(`${DEFAULTS_PATH}/values`, body),
  savePrices: (body: PropertyStartingPrices) => ApiClient.put<PropertyStartingValues>(`${DEFAULTS_PATH}/pricing`, body),
  previewBulk: (body: BulkSettingsRequest) => ApiClient.post<BulkSettingsResult>('/properties/bulk-settings/preview', body),
  applyBulk: (body: BulkSettingsRequest) => ApiClient.post<BulkSettingsResult>('/properties/bulk-settings/apply', body),
};
