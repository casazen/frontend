import type { TFunction } from 'i18next';
import { formatEuro, LOWEST_MONTHLY_PRICE } from './site-pricing';

export interface SiteFaqItem {
  question: string;
  answer: string;
}

const AI_PMS_FAQ_COUNT = 10;
const HOME_FAQ_COUNT = 10;

function faqItems(t: TFunction, language: string, prefix: string, count: number): SiteFaqItem[] {
  const price = formatEuro(LOWEST_MONTHLY_PRICE, language);
  return Array.from({ length: count }, (_, index) => ({
    question: t(`${prefix}.q${index + 1}`),
    answer: t(`${prefix}.a${index + 1}`, { price }),
  }));
}

/** The questions of the "PMS AI" page: the page shows them and its `FAQPage` JSON-LD declares the same text. */
export function aiPmsFaq(t: TFunction, language: string): SiteFaqItem[] {
  return faqItems(t, language, 'site.aiPms', AI_PMS_FAQ_COUNT);
}

export function homeFaq(t: TFunction, language: string): SiteFaqItem[] {
  return faqItems(t, language, 'site.home.faq', HOME_FAQ_COUNT);
}
