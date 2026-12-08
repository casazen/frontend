export function resolveGoogleMapsKey(value: unknown): string | null {
  const key = typeof value === 'string' ? value.trim() : '';
  return key.length > 0 ? key : null;
}

export function googleMapsKey(): string | null {
  return resolveGoogleMapsKey(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
}

// The pin of the street map is an advanced marker, which needs a map ID: Google's demo ID draws the standard map until the
// product owner creates one in Google Cloud.
export function googleMapsMapId(): string {
  return resolveGoogleMapsKey(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID) ?? 'DEMO_MAP_ID';
}
