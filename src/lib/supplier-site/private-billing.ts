import { isIsoCountryCode } from '@/lib/countries';
import { isValidFiscalCode, normalizeFiscalCode } from '@/lib/fiscal-code';

export interface PrivateBilling {
  fiscalCode: string;
  address: string;
  city: string;
  province?: string;
  postalCode: string;
  countryCode: string;
}

export const EMPTY_BILLING: PrivateBilling = { fiscalCode: '', address: '', city: '', postalCode: '', countryCode: 'IT' };

export function normalizeBilling(value: PrivateBilling = EMPTY_BILLING): PrivateBilling {
  return {
    fiscalCode: normalizeFiscalCode(value.fiscalCode),
    address: value.address.trim(),
    city: value.city.trim(),
    province: value.province?.trim().toUpperCase() || undefined,
    postalCode: value.postalCode.trim().toUpperCase(),
    countryCode: value.countryCode.trim().toUpperCase(),
  };
}

export function billingErrors(value?: PrivateBilling): Partial<Record<keyof PrivateBilling, true>> {
  const b = normalizeBilling(value);
  const errors: Partial<Record<keyof PrivateBilling, true>> = {};
  const italy = b.countryCode === 'IT';
  if (!isIsoCountryCode(b.countryCode)) errors.countryCode = true;
  if (italy ? !isValidFiscalCode(b.fiscalCode) : !/^[A-Z0-9]{4,40}$/.test(b.fiscalCode)) errors.fiscalCode = true;
  if (!b.address || b.address.length > 60) errors.address = true;
  if (!b.city || b.city.length > 60) errors.city = true;
  if (italy ? !/^[A-Z]{2}$/.test(b.province ?? '') : (b.province?.length ?? 0) > 35) errors.province = true;
  if (italy ? !/^\d{5}$/.test(b.postalCode) : !/^[A-Z0-9][A-Z0-9 -]{0,9}$/.test(b.postalCode)) errors.postalCode = true;
  return errors;
}

export function billingValid(value?: PrivateBilling) {
  return Object.keys(billingErrors(value)).length === 0;
}
