import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, Megaphone, Newspaper } from 'lucide-react';
import { isSocialAdChannel } from '@/api/marketing-studio.api';
import { TONE_STYLES } from '@/components/shared/calm/calm-tone';
import { displayableMediaUrls } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import { channelToneOf } from './channel-kind';
import { ChannelLogo } from './channel-logos';

function ChannelGlyph({ channel, className, strokeWidth }: { channel: string; className?: string; strokeWidth?: number }) {
  const props = { className, strokeWidth, 'aria-hidden': true } as const;
  switch (channel) {
    case 'email':
      return <Mail {...props} />;
    case 'newsletter':
      return <Newspaper {...props} />;
    default:
      return <Megaphone {...props} />;
  }
}

export function ChannelPill({ channel, className }: { channel: string; className?: string }) {
  const { t } = useTranslation();
  const tone = TONE_STYLES[channelToneOf(channel)];
  return (
    <span
      data-testid="channel-pill"
      className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs font-semibold shadow-sm ring-1 ring-inset ring-border', className)}
    >
      {isSocialAdChannel(channel) ? (
        <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full bg-white ring-1 ring-inset ring-black/5">
          <ChannelLogo channel={channel} className="size-3.5" />
        </span>
      ) : (
        <span aria-hidden="true" className={cn('grid size-5 shrink-0 place-items-center rounded-full', tone.badge, tone.accent)}>
          <ChannelGlyph channel={channel} className="size-3" strokeWidth={2} />
        </span>
      )}
      <span className="min-w-0 truncate">{t('marketingStudio.channels.' + channel)}</span>
    </span>
  );
}

interface ContentCoverProps {
  channel: string;
  /** The pictures to try in order: the ones of the content first, then the photos of the house. */
  pictures: ReadonlyArray<string | null | undefined>;
  className?: string;
  children?: ReactNode;
}

/** The picture on top of an idea or a content: the photo the guest will see, or the colour and the symbol of its channel when there is none. */
export function ContentCover({ channel, pictures, className, children }: ContentCoverProps) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const cover = displayableMediaUrls(pictures).find((url) => !failed.includes(url));
  const tone = TONE_STYLES[channelToneOf(channel)];
  return (
    <div className={cn('relative h-36 w-full overflow-hidden', tone.badge, className)} data-testid="content-cover">
      {cover ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed((list) => [...list, cover])}
          className="size-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className={cn('grid size-full place-items-center', tone.accent)}>
          {isSocialAdChannel(channel) ? (
            <span className="grid size-16 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-inset ring-black/5">
              <ChannelLogo channel={channel} className="size-10" />
            </span>
          ) : (
            <ChannelGlyph channel={channel} className="size-12 opacity-70" strokeWidth={1.5} />
          )}
        </div>
      )}
      <div className="absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
        <ChannelPill channel={channel} />
        {children}
      </div>
    </div>
  );
}
