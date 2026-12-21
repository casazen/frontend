import type { TFunction } from 'i18next';

const KNOWN_CHANNELS = ['Airbnb', 'BookingCom', 'Direct', 'Other'];

export function ownerChannelLabel(channel: string, t: TFunction): string {
  return KNOWN_CHANNELS.includes(channel) ? t(`ownerPortal.bookings.channel.${channel}`) : channel;
}
