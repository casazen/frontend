import type { TFunction } from 'i18next';
import type { DirectBookingQuote } from '@/types';

type QuoteTouristTax = DirectBookingQuote['touristTax'];

export function quoteTouristTaxLabel(tax: QuoteTouristTax, t: TFunction): string {
  const canton = tax.switzerland?.canton;
  return canton ? t('booking.form.price.touristTaxCanton', { canton }) : t('booking.form.price.touristTax');
}

export function quoteTouristTaxText(tax: QuoteTouristTax, t: TFunction, money: (value: number) => string): string {
  if (tax.status === 'Calculated') return money(tax.amount ?? 0);
  if (tax.status === 'ChildAgesRequired') return t('booking.form.price.taxNeedsAges');
  const swiss = tax.switzerland;
  if (!swiss) return t('booking.form.price.taxNotCalculated');
  if (swiss.gap === 'MunicipalityUnknown') return t('booking.form.price.swissMunicipalityUnknown');
  if (swiss.gap === 'TicinoLongStay') return t('booking.form.price.swissLongStay');
  return t('booking.form.price.swissNoRule', { canton: swiss.canton ?? '' });
}
