import type { Property } from '@/types';

// Long-term rentals follow Italian rules (RLI registration, cedolare secca, APE): only a property in Italy can have a lease. A property without a country is an old Italian one.
export function allowsLongRent(property: { country?: Property['country'] | null }): boolean {
  const country = property.country?.trim().toUpperCase();
  return !country || country === 'IT';
}
