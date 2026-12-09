const DEFAULT_CURRENCY = 'EUR';

export function offersCurrencyChoice(currencies: readonly string[] | null | undefined): currencies is readonly string[] {
  return Array.isArray(currencies) && currencies.length > 1;
}

export function shownCurrency(asked: string | null | undefined, currencies: readonly string[] | null | undefined, answered: string): string {
  return asked && currencies?.includes(asked) ? asked : answered;
}

// Mirrors the server's rule for a scope that holds homes of two currencies: the currency of most homes, the euro on a tie.
export function currenciesOf(properties: ReadonlyArray<{ currency?: string | null }>): { currencies: string[]; preferred: string } {
  const counts = new Map<string, number>();
  for (const { currency } of properties) {
    const code = (currency ?? DEFAULT_CURRENCY).toUpperCase();
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const currencies = [...counts.keys()].sort();
  const preferred = [...counts.entries()].sort(
    ([a, left], [b, right]) => right - left || Number(b === DEFAULT_CURRENCY) - Number(a === DEFAULT_CURRENCY) || a.localeCompare(b),
  )[0]?.[0];
  return { currencies, preferred: preferred ?? DEFAULT_CURRENCY };
}
