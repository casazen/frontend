import type { TFunction } from 'i18next';
import { EXTRA_HOME, formatEuro, LOWEST_MONTHLY_PRICE, MODULES, SITE_PLANS } from './site-pricing';

export interface SiteFaqItem {
  question: string;
  answer: string;
}

const AI_PMS_FAQ_COUNT = 10;
// The home keeps the six questions a host asks first; the PMS AI page answers all ten of its own.
const HOME_FAQ_NUMBERS = [1, 2, 9, 10, 3, 8] as const;

function faqItems(
  t: TFunction,
  language: string,
  prefix: string,
  numbers: readonly number[],
  values: Record<string, string | number> = {},
): SiteFaqItem[] {
  const price = formatEuro(LOWEST_MONTHLY_PRICE, language);
  return numbers.map((number) => ({
    question: t(`${prefix}.q${number}`),
    answer: t(`${prefix}.a${number}`, { price, ...values }),
  }));
}

/** The questions of the "PMS AI" page: the page shows them and its `FAQPage` JSON-LD declares the same text. */
export function aiPmsFaq(t: TFunction, language: string): SiteFaqItem[] {
  const [agency, host] = SITE_PLANS;
  const euro = (amount: number) => formatEuro(amount, language);
  const hostTotal = host.monthly + 2 * EXTRA_HOME;
  const agencyTotal = 10 * agency.monthly;
  const numbers = Array.from({ length: AI_PMS_FAQ_COUNT }, (_, index) => index + 1);
  return faqItems(t, language, 'site.aiPms', numbers, {
    price: euro(host.monthly),
    extraHome: euro(EXTRA_HOME),
    hostTotal: euro(hostTotal),
    hostWithAi: euro(hostTotal + MODULES.ai.monthly),
    agencyUnit: euro(agency.monthly),
    agencyTotal: euro(agencyTotal),
    agencyWithAi: euro(agencyTotal + MODULES.ai.monthly),
    aiPrice: euro(MODULES.ai.monthly),
    aiTokens: MODULES.ai.included,
  });
}

export function homeFaq(t: TFunction, language: string): SiteFaqItem[] {
  return faqItems(t, language, 'site.home.faq', HOME_FAQ_NUMBERS);
}

export function channelFaq(t: TFunction, language: string): SiteFaqItem[] {
  return faqItems(t, language, 'site.channels', [1, 2, 3]);
}
