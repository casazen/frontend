import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Megaphone, Share2, type LucideIcon } from 'lucide-react';
import { adChannels, socialPostChannels, type SocialAdChannel } from '@/api/marketing-studio.api';
import { TILE_PRESS_FEEDBACK } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ChannelLogo } from './channel-logos';
import { metaPlatform } from './social/use-direct-publishing';

interface SocialChannelPickerProps {
  value: SocialAdChannel;
  onChange: (channel: SocialAdChannel) => void;
  disabled?: boolean;
  metaOnly?: boolean;
}

const GROUPS: ReadonlyArray<{ id: 'socialGroup' | 'adsGroup'; icon: LucideIcon; channels: readonly SocialAdChannel[] }> = [
  { id: 'socialGroup', icon: Share2, channels: socialPostChannels },
  { id: 'adsGroup', icon: Megaphone, channels: adChannels },
];

// The radios of both groups share one name, so the arrow keys move from the social channels to the adverts and back.
export function SocialChannelPicker({ value, onChange, disabled = false, metaOnly = false }: SocialChannelPickerProps) {
  const { t } = useTranslation();
  const name = useId();
  return (
    <div className="space-y-5" data-testid="social-channel-picker">
      {GROUPS.filter(group => !metaOnly || group.id === 'socialGroup').map((group) => (
        <fieldset key={group.id} className="m-0 min-w-0 border-0 p-0" disabled={disabled}>
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground/80">
            <group.icon aria-hidden="true" className="size-4 shrink-0" />
            {t(`marketingStudio.socialEditor.${group.id}`)}
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.channels.filter(channel => !metaOnly || metaPlatform(channel)).map((channel) => (
              <label
                key={channel}
                className={cn(
                  'relative flex min-h-11 min-w-0 cursor-pointer flex-col items-start gap-2 rounded-xl border bg-background p-3 text-left transition-[background-color,box-shadow,scale] duration-150 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-3 sm:pr-9',
                  TILE_PRESS_FEEDBACK,
                  'has-checked:bg-muted/60 has-checked:ring-2 has-checked:ring-foreground',
                  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                  'has-disabled:cursor-not-allowed has-disabled:opacity-60',
                )}
                data-testid={`social-channel-${channel}`}
              >
                <input
                  type="radio"
                  name={name}
                  value={channel}
                  checked={value === channel}
                  onChange={() => onChange(channel)}
                  aria-labelledby={`${name}-${channel}`}
                  aria-describedby={`${name}-${channel}-hint`}
                  className="peer sr-only"
                />
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-inset ring-black/5">
                  <ChannelLogo channel={channel} className="size-7" />
                </span>
                <span className="min-w-0">
                  <span id={`${name}-${channel}`} className="block break-words text-sm font-semibold leading-snug">
                    {t(`marketingStudio.channels.${channel}`)}
                  </span>
                  <span id={`${name}-${channel}-hint`} className="block break-words text-xs text-foreground/70">
                    {t(`marketingStudio.socialEditor.channelHints.${channel}`)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full text-transparent ring-2 ring-inset ring-muted-foreground transition-colors peer-checked:bg-foreground peer-checked:text-background peer-checked:ring-foreground"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
