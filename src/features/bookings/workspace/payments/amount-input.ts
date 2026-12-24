/** What a host types as an amount: a comma or a dot for the cents, dots or spaces between the thousands. `null` when it is not a positive amount with at most two decimals. */
export function parseAmount(text: string): number | null {
  const compact = text.replace(/[\s\u00a0€]/g, '');
  const normalized = compact.includes(',') ? compact.replace(/\./g, '').replace(',', '.') : compact.replace(/\.(?=\d{3}(\D|$))/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 ? value : null;
}

export function amountInputText(value: number): string {
  return value.toFixed(2).replace('.', ',');
}
