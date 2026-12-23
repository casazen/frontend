const PROPERTIES_SECTION = /^\/app\/short-rent\/(?:properties(?:\/.*)?|interventions)\/?$/;

/** The section «Immobili», whose boards start the trail from «Immobili» and, on a phone, write the title of the page in the top bar. */
export function isPropertiesSection(pathname: string): boolean {
  return PROPERTIES_SECTION.test(pathname);
}
