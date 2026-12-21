import { propertiesListPath, propertyDetailPath } from './mode/paths';

const AREA = 'short-rent' as const;

export const PROPERTIES_PATH = propertiesListPath(AREA);

export const PROPERTY_CREATE_PATH = `${propertiesListPath(AREA)}/create`;

export const PROPERTY_CONNECTION_JOURNEY_PATH = '/app/short-rent/activation';

export const propertyConnectionJourneyPath = (propertyId?: string | null) =>
  propertyId ? `${PROPERTY_CONNECTION_JOURNEY_PATH}?${new URLSearchParams({ propertyId })}` : PROPERTY_CONNECTION_JOURNEY_PATH;

export const PROPERTY_DRAWER_KIND = 'property';

export const propertyPath = (id: string) => propertyDetailPath(AREA, id);

export const propertyEditPath = (id: string) => `${propertyPath(id)}/edit`;

export const propertyPricingPath = (id: string) => `${propertyPath(id)}/pricing`;

export const propertyTabPath = (id: string, tab: string) => `${propertyPath(id)}?tab=${tab}`;

export const propertyActivationPath = (id: string) => `${propertyPath(id)}/activation`;

export const propertyWizardPath = (id: string, step?: string) =>
  `${PROPERTY_CREATE_PATH}?propertyId=${encodeURIComponent(id)}${step ? `&step=${encodeURIComponent(step)}` : ''}`;

export const propertyCalendarPath = (id: string) => `/app/${AREA}/bookings/calendar?propertyId=${encodeURIComponent(id)}`;

export const propertyNewBookingPath = (id: string) => `/app/${AREA}/bookings/create?propertyId=${encodeURIComponent(id)}`;

export const propertyBookingsPath = (id: string) => `/app/${AREA}/bookings?propertyId=${encodeURIComponent(id)}`;

export const propertyServiceRequestPath = (id: string) => `/app/${AREA}/marketplace?propertyId=${encodeURIComponent(id)}`;

export const AUTOMATIONS_PATH = `/app/${AREA}/automations`;

export const HOUSE_GUIDE_SETTINGS_PATH = `/app/${AREA}/settings/house-guide`;

export const houseGuidePath = (propertyId?: string | null, field?: string) => {
  const query = new URLSearchParams();
  if (propertyId) query.set('propertyId', propertyId);
  if (field) query.set('field', field);
  const search = query.toString();
  return search ? `${HOUSE_GUIDE_SETTINGS_PATH}?${search}` : HOUSE_GUIDE_SETTINGS_PATH;
};
