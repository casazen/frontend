import { Building2, Globe, PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import { cn } from '@/lib/utils';
import { channelLabel } from './crm-labels';

interface ChannelBadgeProps {
  channel: string;
  /** The name of the portal of a booking whose source has no value of its own (`OtherChannel`). */
  portal?: string | null;
  className?: string;
}

/** Where a guest booked: the logo people recognise at a glance for a portal, the icon and the name for the site and the hand-made bookings. */
export function ChannelBadge({ channel, portal, className }: ChannelBadgeProps) {
  const { t } = useTranslation();
  const label = channelLabel(t, channel, portal);
  const glyph = { className: 'size-3 shrink-0', 'aria-hidden': true } as const;
  const chip = (
    <span className={cn('inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground', className)}>
      {channel === 'Direct' ? <Globe {...glyph} /> : channel === 'Manual' || channel === 'Local' ? <PenLine {...glyph} /> : <Building2 {...glyph} />}
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
  return <BrandLogo brand={channel === 'OtherChannel' ? portal : channel} label={label} fallback={chip} className={className} />;
}
