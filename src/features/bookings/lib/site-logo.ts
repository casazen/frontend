import { createContext, useContext } from 'react';
import { httpsUrlOrNull } from '@/features/marketplace/lib/marketplace-entry';

export const CASAZEN_BRAND = 'CasaZen';

export interface SiteLogo {
  brand: string | null;
  src: string | null;
}

/**
 * The logo that stands for a booking of the booking site, in place of the generic «Sito diretto»: the agency's own logo when the guest booked
 * on the agency's site, CasaZen's when they booked on CasaZen's site. `null` for any other origin (a portal keeps its own logo) and for the
 * agency's site while the org has no logo: a logo nobody uploaded is not made up, the caller keeps its words.
 */
export function siteLogoOf(origin: string | null | undefined, agencyLogoUrl: string | null): SiteLogo | null {
  if (origin === 'AgencySite') return agencyLogoUrl ? { brand: null, src: agencyLogoUrl } : null;
  if (origin === 'CasaZenSite') return { brand: CASAZEN_BRAND, src: null };
  return null;
}

// The host's own channels: the site, its booking pages and its shop window run on CasaZen, under the agency's logo when it has one.
const OWN_SITE_CHANNELS = new Set(['Direct', 'Storefront']);

/**
 * The logo of a channel that is the host's own site, when nothing says which site it was (a conversation, a guest's channels, an older
 * booking without `origin`): the agency's logo when the org uploaded one, CasaZen's otherwise. `null` for a portal, which keeps its own.
 */
export function ownSiteLogoOf(channel: string | null | undefined, agencyLogoUrl: string | null): SiteLogo | null {
  if (!channel || !OWN_SITE_CHANNELS.has(channel)) return null;
  return agencyLogoUrl ? { brand: null, src: agencyLogoUrl } : { brand: CASAZEN_BRAND, src: null };
}

/** Only an https address: the logo is shown to every member, so a value that is not one is never loaded. */
export function agencyLogoOf(org: { logoUrl?: string | null } | null | undefined): string | null {
  return httpsUrlOrNull(org?.logoUrl);
}

// Outside the shell (a test, a public page) there is no org: the agency's site keeps its words, CasaZen's site keeps its logo.
export const AgencyLogoContext = createContext<string | null>(null);

export function useAgencyLogo(): string | null {
  return useContext(AgencyLogoContext);
}
