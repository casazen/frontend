import { isAgentsSection } from '@/features/agents/agents-paths';

const PROPERTIES_SECTION = /^\/app\/short-rent\/(?:properties(?:\/.*)?|interventions)\/?$/;

/** The section «Immobili», whose boards start the trail from «Immobili» and, on a phone, write the title of the page in the top bar. */
export function isPropertiesSection(pathname: string): boolean {
  return PROPERTIES_SECTION.test(pathname);
}

const BOOKING_FLOW = /^\/app\/short-rent\/bookings\/(?!(?:manual|calendar|flow)\/?$)[^/]+(?:\/(?:edit|check-in|checkout))?\/?$/;

/** The pages of one booking (its record, new, edit, check-in, check-out): on a phone the title and the way back are in the top bar. */
export function isBookingFlow(pathname: string): boolean {
  return BOOKING_FLOW.test(pathname);
}

/** The pages, besides «Immobili», whose title and way back are in the top bar of a phone. */
export function hasPhoneTitle(pathname: string): boolean {
  return isBookingFlow(pathname) || isAgentsSection(pathname);
}
