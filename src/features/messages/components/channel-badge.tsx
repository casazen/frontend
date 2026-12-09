import { useTranslation } from 'react-i18next';
import { ChannelChip } from '@/components/shared/channel-chip';
import type { MessageHubChannel } from '@/types';
import { channelBrand, channelIcon, channelLabel } from '../lib/channels';

export function ChannelBadge({ channel }: { channel: MessageHubChannel }) {
  const { t } = useTranslation();
  return (
    <ChannelChip
      testId="channel-badge"
      name={channelLabel(channel, t)}
      icon={channelIcon(channel)}
      channel={channel}
      brand={channelBrand(channel)}
      className="whitespace-nowrap"
    />
  );
}
