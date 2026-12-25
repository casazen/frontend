const TO_VERIFY = 'ross1000.area.to_verify';
const NO_ADDRESS = 'ross1000.area.no_address';

/** The API names the same area in two ways: the status of a property, and the code of a refused request. */
const TEXTS: Readonly<Record<string, string>> = {
  ToVerify: TO_VERIFY,
  to_verify: TO_VERIFY,
  NoAddress: NO_ADDRESS,
  no_address: NO_ADDRESS,
};

export const istatAreaText = (area: unknown): string | null => (typeof area === 'string' && Object.hasOwn(TEXTS, area) ? TEXTS[area] : null);
