/** Older documents can have no currency: the number alone, never as euros. */
export function billMoney(value: number, currency: string | null, language: string) {
  if (!currency || !/^[a-z]{3}$/i.test(currency)) return new Intl.NumberFormat(language).format(value);
  return new Intl.NumberFormat(language, { style: 'currency', currency }).format(value);
}
