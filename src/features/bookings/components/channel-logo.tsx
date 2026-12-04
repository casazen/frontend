import { BrandLogo, type BrandLogoProps } from '@/components/shared/brand-logo';
import { siteLogoOf, useAgencyLogo } from '../lib/site-logo';

interface ChannelLogoProps extends Omit<BrandLogoProps, 'src'> {
  /** The `origin` of the booking: behind the booking site, the agency's site or CasaZen's. */
  origin?: string | null;
}

/**
 * The logo of the channel of a booking, as `BrandLogo` draws a portal's: for a booking of the booking site, the logo of the site the guest
 * booked on (the agency's or CasaZen's, `siteLogoOf`) instead of the generic «Sito diretto». Without one, the same fallback as before.
 */
export function ChannelLogo({ origin, brand, ...props }: ChannelLogoProps) {
  const site = siteLogoOf(origin, useAgencyLogo());
  return <BrandLogo {...props} brand={site ? site.brand : brand} src={site?.src ?? null} />;
}
