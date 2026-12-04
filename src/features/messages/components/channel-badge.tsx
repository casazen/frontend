import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { MessageHubChannel } from '@/types';
import { channelBrand, channelIcon, channelLabel } from '../lib/channels';

const ICON_PROPS = { className: 'size-3', 'aria-hidden': true };

/**
 * Where a conversation comes from. A portal is its logo, the brand the host knows at a glance, with its name for screen readers; the
 * site of the host («Diretto»), the shop window and WhatsApp, that have no logo of ours, are an icon and one word, and so is a portal whose
 * logo does not load. The meaning is never an icon alone. `channelIcon` hands back one of the icons of a fixed table, never a new
 * component, so it is safe to use as an element type; `createElement` says so to the linter that cannot know it.
 */
export function ChannelBadge({ channel }: { channel: MessageHubChannel }) {
  const { t } = useTranslation();
  const label = channelLabel(channel, t);
  const words = (
    <Badge variant="outline" className={cn('gap-1 whitespace-nowrap font-medium',
      channel === 'WhatsApp' && 'border-success-border bg-success-soft text-success-foreground',
      (channel === 'Booking' || channel === 'Expedia' || channel === 'Vrbo') && 'border-info-border bg-info-soft text-info-foreground',
      channel === 'Airbnb' && 'border-primary/20 bg-primary-soft text-primary-text')}>
      {createElement(channelIcon(channel), ICON_PROPS)}
      {label}
    </Badge>
  );
  return (
    <span className="inline-flex" data-testid="channel-badge" data-channel={channel}>
      <BrandLogo brand={channelBrand(channel)} variant="chip" label={label} fallback={words} />
    </span>
  );
}
