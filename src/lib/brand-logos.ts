import { INTEGRATION_GROUPS } from '@/site/integrations-catalog';

export interface BrandLogoFile {
  src: string;
  onDark: boolean;
}

/** «Booking.com», «BookingCom», «BOOKING_COM» and «booking com» are one brand. */
function brandKey(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** The names CasaZen gives a brand elsewhere than in the catalogue: the channel of a booking or of a message, a calendar app. */
const ALIASES: Record<string, string> = {
  booking: 'Booking.com',
  apple: 'iCloud',
  applecalendar: 'iCloud',
  icloudcalendar: 'iCloud',
  outlookcalendar: 'Outlook',
  microsoftoutlook: 'Outlook',
};

const LOGOS = new Map<string, BrandLogoFile>();
for (const group of INTEGRATION_GROUPS) {
  for (const entry of group.entries) {
    if (entry.logo && !LOGOS.has(brandKey(entry.name))) LOGOS.set(brandKey(entry.name), { src: entry.logo, onDark: entry.onDark === true });
  }
}

/**
 * The logo of a portal or a service, from the files the public site already shows on our own host (`public/integrations/`):
 * never a file linked from a third party. `null` when the brand has none, and the caller shows its name or an icon instead.
 */
export function brandLogoFor(name: string | null | undefined): BrandLogoFile | null {
  if (!name) return null;
  const key = brandKey(name);
  return LOGOS.get(key) ?? LOGOS.get(brandKey(ALIASES[key] ?? '')) ?? null;
}
