/** A country as the reader says it: the code of two letters in their language, a name of the official tables (all capitals) with only its initials in capitals. */
export function countryName(value: string, language: string): string {
  const country = value.trim();
  if (/^[A-Z]{2}$/.test(country)) return new Intl.DisplayNames([language], { type: 'region' }).of(country) ?? country;
  if (country !== country.toLocaleUpperCase(language)) return country;
  return country.toLocaleLowerCase(language).replace(/(^|[\s('-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase(language));
}
