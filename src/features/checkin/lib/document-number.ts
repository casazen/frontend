/** Alloggiati code of Italy (`Stati` table); the same constant as the backend `AlloggiatiRecordRules.ItalyStateCode`. */
export const ITALY_STATE_CODE = '100000100';

const ITALIAN_IDENTITY_CARD = /^C[A-Z]\d{5}[A-Z]{2}$/;
const ITALIAN_PAPER_CARD_OR_PASSPORT = /^[A-Z]{2}\d{7}$/;
const COMMON_NUMBER = /^[A-Z0-9]{4,20}$/;

/**
 * Whether a normalised document number (upper case, no spaces) has the shape of its document. An Italian citizen is held to the
 * format of the Italian document; any other document, and a driving licence, to the common rule (4 to 20 letters and digits with a digit).
 * It checks the form, not the existence of the document: no register is consulted.
 */
export function isPlausibleDocumentNumber(number: string, kind: string, citizenshipCode: string | null): boolean {
  if (citizenshipCode !== ITALY_STATE_CODE) return isCommonDocumentNumber(number);
  if (kind === 'IdentityCard') return ITALIAN_IDENTITY_CARD.test(number) || ITALIAN_PAPER_CARD_OR_PASSPORT.test(number);
  if (kind === 'Passport') return ITALIAN_PAPER_CARD_OR_PASSPORT.test(number);
  return isCommonDocumentNumber(number);
}

function isCommonDocumentNumber(number: string): boolean {
  return COMMON_NUMBER.test(number) && /\d/.test(number);
}
