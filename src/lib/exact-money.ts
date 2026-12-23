export function exactMoney(cents: number, language: string, currency?: string | null): string {
  return new Intl.NumberFormat(language, { style: 'currency', currency: currency || 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}
