// The plain function of the keys, so that the rows of the supplier's day (which narrow `t`) can use it too.
type Translate = (key: string) => string;

interface Placed {
  propertyId?: string | null;
  propertyName?: string | null;
  location?: string | null;
}

export function isWithoutProperty(request: Pick<Placed, 'propertyId'>): boolean {
  return !request.propertyId;
}

export function noPropertyLabel(request: Pick<Placed, 'location'>, t: Translate): string {
  return [t('serviceRequest.place.none'), request.location?.trim()].filter(Boolean).join(' · ');
}

export function requestPlaceName(request: Placed, t: Translate): string | null {
  if (isWithoutProperty(request)) return noPropertyLabel(request, t);
  return request.propertyName?.trim() || null;
}

interface SupplierPlaced {
  city?: string | null;
  postalCode?: string | null;
  location?: string | null;
}

export function supplierPlaceLabel(request: SupplierPlaced, t: Translate): string {
  const city = request.city?.trim();
  if (city) return request.postalCode ? `${city} (${request.postalCode})` : city;
  return request.location?.trim() || t('serviceRequest.place.none');
}
