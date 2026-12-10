import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { siteLogoOf, useAgencyLogo } from '@/features/bookings/lib/site-logo';
import { BrandLogo } from './brand-logo';

const PORTALS_WITHOUT_OWN_TONE = new Set(['Booking', 'BookingCom', 'Booking.com', 'Expedia', 'Vrbo', 'TripAdvisor', 'Agoda']);

function toneOf(channel: string | null | undefined): string | null {
  if (!channel) return null;
  if (channel === 'WhatsApp') return 'border-success-border bg-success-soft text-success-foreground';
  if (channel === 'Airbnb') return 'border-primary/20 bg-primary-soft text-primary-text';
  if (PORTALS_WITHOUT_OWN_TONE.has(channel)) return 'border-info-border bg-info-soft text-info-foreground';
  return null;
}

interface ChannelPillProps {
  name: string;
  icon: LucideIcon;
  /** The code of the channel, only for its tone: a portal is tinted, the host's own channels stay neutral. */
  channel?: string | null;
  className?: string;
}

/** A channel without a logo of ours: an icon and its name in one pill, so the meaning is never an icon alone nor a bare word. */
export function ChannelPill({ name, icon: Icon, channel, className }: ChannelPillProps) {
  return (
    <Badge variant="outline" className={cn('max-w-full gap-1 font-medium', toneOf(channel), className)}>
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{name}</span>
    </Badge>
  );
}

interface ChannelChipProps extends ChannelPillProps {
  /** The brand the logo is looked up by: always the code, never a free-text name that could match a wrong brand. */
  brand: string | null | undefined;
  /** A logo that comes with the data, tried before ours. */
  src?: string | null;
  origin?: string | null;
  testId?: string;
}

/** Where a booking or a conversation comes from, the same everywhere: the portal's logo, or the pill when there is none or it does not load. */
export function ChannelChip({ name, icon, channel, brand, src, origin, testId, className }: ChannelChipProps) {
  const { t } = useTranslation();
  const siteOrigin = channel === 'Direct' && (origin === 'AgencySite' || origin === 'CasaZenSite') ? origin : null;
  const site = siteLogoOf(siteOrigin, useAgencyLogo());
  const label = siteOrigin ? t(`booking.origin.${siteOrigin}`) : name;
  return (
    <span className={cn('inline-flex min-w-0 max-w-full', className)} data-testid={testId}>
      <BrandLogo brand={site ? site.brand : brand} src={site?.src ?? src} variant="chip" label={label} fallback={<ChannelPill name={label} icon={icon} channel={channel ?? brand} />} />
    </span>
  );
}
