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
  directOrigins?: readonly string[] | null;
  portal?: string | null;
}

/** A channel a guest booked on, by the logo of the portal when it has one; otherwise its icon and its name in a pill, as everywhere in the app. */
export function CrmChannelName({ channel, portal, directOrigins }: CrmChannelProps) {
  const { t } = useTranslation();
  // The logo is looked up by the code, never by the name: the name of an `OtherChannel` is free text of the channel manager and could match a wrong brand.
  const origins = channel === 'Direct' && directOrigins?.length ? directOrigins : [null];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {origins.map((origin) => (
        <ChannelChip key={origin ?? channel} origin={origin} brand={channel} channel={channel} name={channelLabel(t, channel, portal)} icon={channelIconOf(channel)} />
      ))}
    </span>
  );
}

/** The channels of a guest as small chips: the logo of a portal, the icon and the name of the others. */
export function CrmChannelChips({ channels, label, directOrigins }: { channels: readonly string[]; label: string; directOrigins?: readonly string[] | null }) {
  if (channels.length === 0) return null;
  return (
    <ul role="list" aria-label={label} data-testid="crm-channels" className="flex flex-wrap items-center gap-1">
      {channels.map((channel) => (
        <li key={channel} className="inline-flex max-w-full" data-channel={channel}>
          <CrmChannelName channel={channel} directOrigins={directOrigins} />
        </li>
      ))}
    </ul>
  );
}
