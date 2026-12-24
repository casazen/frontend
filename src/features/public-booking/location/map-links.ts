// The listing supplies an explicitly public address, never the private address of the stay.
export function googleMapSource(city?: string | null, address?: string | null): string | null {
  const street = address?.trim();
  const query = [street, city?.trim()].filter(Boolean).join(', ');
  if (!query) return null;
  const params = new URLSearchParams({ q: query, z: street ? '17' : '13', output: 'embed' });
  return `https://www.google.com/maps?${params.toString()}`;
}
