import type { SettingsLastChange } from './settings-audit.types';

export interface PropertyStartingFields {
  checkInFrom: string | null;
  checkOutBy: string | null;
  lateArrivalUntil: string | null;
  damageDeposit: number | null;
  cleaningFee: number | null;
  cancellationPolicyId: string | null;
}

export interface PropertyStartingPrices {
  minNights: number | null;
  weekendSurchargePercent: number | null;
  weeklyDiscountPercent: number | null;
  monthlyDiscountPercent: number | null;
  petFee: number | null;
  extraGuestFeePerNight: number | null;
}

export interface PropertyStartingValues extends PropertyStartingFields, PropertyStartingPrices, SettingsLastChange {}

export const BULK_SETTING_FIELDS = [
  'checkInFrom', 'checkOutBy', 'lateArrivalUntil', 'damageDeposit', 'cleaningFee', 'cancellationPolicyId',
  'minNights', 'weekendSurchargePercent', 'weeklyDiscountPercent', 'monthlyDiscountPercent', 'petFee', 'extraGuestFeePerNight',
] as const;
export type BulkSettingField = (typeof BULK_SETTING_FIELDS)[number];

export interface BulkSettingsRequest {
  propertyIds: string[];
  field: BulkSettingField;
  value: string | null;
}

export interface BulkSettingsResult {
  field: BulkSettingField;
  changedCount: number;
  items: { propertyId: string; name: string; shortCode: string | null; current: string | null; next: string | null; changes: boolean }[];
}
