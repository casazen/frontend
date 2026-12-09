const ITALY = '39';
const ITALIAN_MOBILE_WITH_PREFIX = /^39\d{10}$/;
const INTERNATIONAL_NUMBER = /^[1-9]\d{7,14}$/;

export function whatsAppNumber(phone: string): string | null {
  const compact = phone.replace(/[\s().\-/]/g, '');
  let digits: string;
  if (compact.startsWith('+')) digits = compact.slice(1);
  else if (compact.startsWith('00')) digits = compact.slice(2);
  // A number without its country code is taken as Italian, the market of CasaZen; an Italian number never starts with 39 and has
  // at most 11 digits, so 39 followed by 10 digits is an Italian mobile already written with its prefix.
  else if (ITALIAN_MOBILE_WITH_PREFIX.test(compact)) digits = compact;
  else digits = ITALY + compact;
  return INTERNATIONAL_NUMBER.test(digits) ? digits : null;
}

export function whatsAppHref(phone: string, text?: string): string | null {
  const number = whatsAppNumber(phone);
  if (!number) return null;
  const message = text?.trim();
  return message ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : `https://wa.me/${number}`;
}
