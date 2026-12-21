import { MODULES } from '@/site/site-pricing';

// Agreement art. 4: every line at 30% off for 36 months. The partner packages bring AI to 10M tokens and SDI to 300 documents per VAT number.
export const PARTNER_PACKAGES = { ai: 24, sdi: 64.5 } as const;
export const PARTNER_AI_TOKENS = 10;
export const PARTNER_SDI_DOCUMENTS = 300;
const CODE = /^[A-Z0-9][A-Z0-9-]{3,31}$/;

export function normalizePartnerCode(value: string): string | null {
  const code = value.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

const cents = (amount: number) => Math.round(amount * 100);
const discounted = (amount: number, percentOff: number) => Math.round(cents(amount) * (100 - percentOff) / 100);

export function partnerQuote(base: number, ai: boolean, vatCount: number, percentOff: number) {
  const lines = [base, ...(ai ? [MODULES.ai.monthly, PARTNER_PACKAGES.ai] : []),
    ...(vatCount > 0 ? [vatCount * MODULES.sdi.monthly, vatCount * PARTNER_PACKAGES.sdi] : [])];
  const list = lines.reduce((sum, line) => sum + cents(line), 0);
  const total = lines.reduce((sum, line) => sum + discounted(line, percentOff), 0);
  return { aiPackage: ai ? PARTNER_PACKAGES.ai : 0, sdiPackage: vatCount * PARTNER_PACKAGES.sdi, list: list / 100, discount: (list - total) / 100, total: total / 100 };
}
