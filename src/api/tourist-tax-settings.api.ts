import type { TouristTaxInUse, TouristTaxPaymentSettings } from '@/types/tourist-tax-settings.types';
import { ApiClient } from './client';

const SETTINGS_PATH = '/orgs/me/tourist-tax-settings';

export const touristTaxSettingsApi = {
  inUse: () => ApiClient.get<TouristTaxInUse>('/tourist-tax/in-use'),
  get: () => ApiClient.get<TouristTaxPaymentSettings>(SETTINGS_PATH),
  save: (body: TouristTaxPaymentSettings) => ApiClient.put<TouristTaxPaymentSettings>(SETTINGS_PATH, body),
};
