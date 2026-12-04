import { useTranslation } from 'react-i18next';
import { Building2, Globe, PenLine, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { cn } from '@/lib/utils';
import { channelLabel } from './crm-labels';

const OWN_CHANNEL_ICONS: Readonly<Record<string, LucideIcon>> = { Direct: Globe, Manual: PenLine, Local: PenLine };

/** The site and the stays entered by hand have an icon of their own; every portal without a logo has the one of a building. */
function ChannelIcon({ channel, className }: { channel: string; className?: string }) {
  const Icon = Object.hasOwn(OWN_CHANNEL_ICONS, channel) ? OWN_CHANNEL_ICONS[channel] : Building2;
  return <Icon className={cn('shrink-0', className)} aria-hidden="true" />;
}

interface CrmChannelProps {
  channel: string;
  /** The name the channel manager gave a portal that has no source of its own (`OtherChannel`). */
  portal?: string | null;
}

/** A channel a guest booked on, by the logo of the portal when it has one; otherwise its icon and its name. */
export function CrmChannelName({ channel, portal }: CrmChannelProps) {
  const { t } = useTranslation();
  const name = channelLabel(t, channel, portal);
  const plain = (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <ChannelIcon channel={channel} className="size-4 text-foreground/70" />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
  // The logo is looked up by the code, never by the name: the name of an `OtherChannel` is free text of the channel manager and could match a wrong brand.
  return <BrandLogo brand={channel} label={name} variant="chip" className="-my-1" fallback={plain} />;
}

/** The channels of a guest as small chips: the logo of a portal, the icon and the name of the others. */
export function CrmChannelChips({ channels, label }: { channels: readonly string[]; label: string }) {
  const { t } = useTranslation();
  if (channels.length === 0) return null;
  return (
    <ul role="list" aria-label={label} data-testid="crm-channels" className="flex flex-wrap items-center gap-1">
      {channels.map((channel) => {
        const name = channelLabel(t, channel);
        return (
          <li key={channel} className="inline-flex max-w-full" data-channel={channel}>
            <BrandLogo
              brand={channel}
              label={name}
              variant="chip"
              fallback={
                <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
                  <ChannelIcon channel={channel} className="size-3" />
                  <span className="min-w-0 break-words">{name}</span>
                </span>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
