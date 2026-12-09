import { useTranslation } from 'react-i18next';
import { Pencil, type LucideIcon } from 'lucide-react';
import { ChannelChip } from '@/components/shared/channel-chip';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { channelLabel } from './crm-labels';

function channelIconOf(channel: string): LucideIcon {
  return channel === 'Local' ? Pencil : CHANNEL_ICONS[channelOf(channel)];
}

interface CrmChannelProps {
  channel: string;
  /** The name the channel manager gave a portal that has no source of its own (`OtherChannel`). */
  portal?: string | null;
}

/** A channel a guest booked on, by the logo of the portal when it has one; otherwise its icon and its name in a pill, as everywhere in the app. */
export function CrmChannelName({ channel, portal }: CrmChannelProps) {
  const { t } = useTranslation();
  // The logo is looked up by the code, never by the name: the name of an `OtherChannel` is free text of the channel manager and could match a wrong brand.
  return <ChannelChip brand={channel} channel={channel} name={channelLabel(t, channel, portal)} icon={channelIconOf(channel)} />;
}

/** The channels of a guest as small chips: the logo of a portal, the icon and the name of the others. */
export function CrmChannelChips({ channels, label }: { channels: readonly string[]; label: string }) {
  const { t } = useTranslation();
  if (channels.length === 0) return null;
  return (
    <ul role="list" aria-label={label} data-testid="crm-channels" className="flex flex-wrap items-center gap-1">
      {channels.map((channel) => (
        <li key={channel} className="inline-flex max-w-full" data-channel={channel}>
          <ChannelChip brand={channel} channel={channel} name={channelLabel(t, channel)} icon={channelIconOf(channel)} />
        </li>
      ))}
    </ul>
  );
}
