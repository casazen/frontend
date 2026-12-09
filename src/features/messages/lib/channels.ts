import type { TFunction } from 'i18next';
import { Globe, MessageCircle, Repeat, type LucideIcon } from 'lucide-react';
import { CHANNEL_ICONS } from '@/features/bookings/lib/ota-stay';
import type { MessageHubChannel } from '@/types';

// The keys are written out (`*Key:` properties) so that the i18n test finds a missing translation.
const CHANNELS: Record<MessageHubChannel, { labelKey: string; icon: LucideIcon; brand?: string }> = {
  WhatsApp: { labelKey: 'messages.whatsApp.channel', icon: MessageCircle },
  Storefront: { labelKey: 'storefrontChat.channel', icon: Globe },
  Direct: { labelKey: 'messages.channel.direct', icon: Globe },
  Airbnb: { labelKey: 'messages.channel.airbnb', icon: CHANNEL_ICONS.Airbnb, brand: 'Airbnb' },
  Booking: { labelKey: 'messages.channel.booking', icon: CHANNEL_ICONS.BookingCom, brand: 'Booking.com' },
  Vrbo: { labelKey: 'messages.channel.vrbo', icon: CHANNEL_ICONS.Vrbo, brand: 'Vrbo' },
  Expedia: { labelKey: 'messages.channel.expedia', icon: CHANNEL_ICONS.Expedia, brand: 'Expedia' },
};

export function channelLabel(channel: MessageHubChannel, t: TFunction): string {
  const known = CHANNELS[channel] as { labelKey: string } | undefined;
  return known ? t(known.labelKey) : channel;
}

export function channelIcon(channel: MessageHubChannel): LucideIcon {
  return (CHANNELS[channel] as { icon: LucideIcon } | undefined)?.icon ?? Repeat;
}

export function channelBrand(channel: MessageHubChannel): string | null {
  return (CHANNELS[channel] as { brand?: string } | undefined)?.brand ?? null;
}
