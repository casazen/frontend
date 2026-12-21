import type { Property } from '@/types';
import type { PolicyNumbers } from './rules/policy-line';
import { ordinaryNight } from '@/lib/ordinary-night';
import { addDays, isStayDate } from '@/lib/stay-dates';
import { pricesStepSchema, pricesUpdatePayload, type PropertyWizardValues } from './property-wizard-model';
import { stayDiscountTiers } from './stay-discounts-model';

interface SampleStay {
  arrival: string;
  nights: number;
  childAge: number | null;
  pet: boolean;
}

export function simulateStay(values: PropertyWizardValues, { arrival, nights, childAge, pet }: SampleStay) {
  if (!isStayDate(arrival) || !Number.isInteger(nights) || nights < values.minNights || nights > 365) return { error: 'priceReview.invalidDates' } as const;
  if (!pricesStepSchema.safeParse(values).success) return { error: 'priceReview.invalid' } as const;
  const rules = pricesUpdatePayload(values);
  if (!rules.nightlyRate) return { error: 'priceReview.invalid' } as const;

  const cents = (amount?: number | null) => Math.round((amount ?? 0) * 100);
  const base = cents(rules.nightlyRate);
  const lodging = base * nights;
  let weekend = 0;
  for (let i = 0; i < nights; i++) {
    weekend += ordinaryNight(addDays(arrival, i), rules.nightlyRate, rules.weekendSurchargePercent).price - base;
  }
  const percent = stayDiscountTiers(values.stayDiscounts).filter((tier) => nights >= tier.minNights).at(-1)?.percentOff ?? 0;
  const discount = Math.round((lodging + weekend) * Math.round(percent * 100) / 10000);
  const band = childAge === null ? undefined : rules.childRateBands?.find(({ fromAge, toAge }) => fromAge <= childAge && childAge <= toAge);
  const child = cents(band?.amountPerNight) * nights;
  const petAmount = pet && values.petsPolicy && values.petsPolicy !== 'No' ? cents(rules.petFee) * (rules.petFeeUnit === 'PerNight' ? nights : 1) : 0;
  const cleaning = cents(rules.cleaningFee);
  const total = lodging + weekend - discount + child + petAmount + cleaning;
  return { error: null, base, lodging, weekend, percent, discount, child, petAmount, cleaning, total };
}


/** Direct bookings of 28 nights or more keep the catalog policy (CancellationRefundPolicy.EffectivePolicy). */
export function simulatedRefund(policy: PolicyNumbers, property: Partial<Property> | undefined, nights: number): PolicyNumbers {
  const customize = nights < 28;
  if (customize && property?.cancellationRefundType === 'NonRefundable') {
    return { fullRefundHours: 24 * 365 * 10, partialRefundHours: 0, partialRefundPercent: 0 };
  }
  const fullRefundHours = (customize ? property?.cancellationFullRefundHours : null) ?? policy.fullRefundHours;
  const partialRefundHours = (customize ? property?.cancellationPartialRefundHours : null) ?? policy.partialRefundHours;
  const partialRefundPercent = (customize ? property?.cancellationPartialRefundPercent : null) ?? policy.partialRefundPercent;
  return { fullRefundHours, partialRefundHours, partialRefundPercent: partialRefundHours < fullRefundHours ? partialRefundPercent : 0 };
}
