import type { TFunction } from 'i18next';
import { formatMoney } from '@/lib/money-format';
import type { CfOfferPrice } from '@/types/concordatofacile.types';

/**
 * The price of the guided contract as the configured Stripe price says it, or null when the API has none: the page then says it is still to
 * be confirmed, never a figure of its own. VAT is named only when the price says how it is applied.
 */
export function formatGuidedContractPrice(offerPrice: CfOfferPrice | null | undefined, language: string, t: TFunction): string | null {
  if (!offerPrice || !Number.isFinite(offerPrice.amountCents)) return null;
  const amount = formatMoney(offerPrice.amountCents / 100, offerPrice.currency, language, t);
  if (offerPrice.taxBehavior === 'inclusive') return t('guidedContract.price.vatIncluded', { amount });
  if (offerPrice.taxBehavior === 'exclusive') return t('guidedContract.price.vatExcluded', { amount });
  return amount;
}
