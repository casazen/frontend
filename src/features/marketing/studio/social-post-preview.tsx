import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  ImageOff,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import type { MarketingCreative } from '@/api/marketing-studio.api';
import type { SocialPlatform } from '@/api/marketing-social.api';
import { cn } from '@/lib/utils';
import { caption } from './channel-rules';

interface SocialPostPreviewProps {
  platform: SocialPlatform;
  creative: MarketingCreative;
  accountName: string;
  username?: string | null;
}

// Where each network folds a long caption behind «altro» in its feed (approximate, as the networks change it over time).
const FOLD_AT: Record<SocialPlatform, number> = { instagram: 125, facebook: 480, linkedin: 210 };

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'C'
  );
}

function CaptionText({ text, platform, lead }: { text: string; platform: SocialPlatform; lead?: string }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const folded = !expanded && text.length > FOLD_AT[platform];
  const shown = folded ? `${text.slice(0, FOLD_AT[platform]).trimEnd()}… ` : text;
  const parts = shown.split(/(#[\p{L}\p{N}_]+)/u);
  return (
    <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.45]">
      {lead ? <strong className="mr-1 font-semibold">{lead}</strong> : null}
      {parts.map((part, index) =>
        part.startsWith('#') ? (
          <span key={index} className={platform === 'instagram' ? 'text-[#00376b]' : 'font-semibold text-[#0a66c2]'}>
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
      {folded ? (
        <button type="button" className="font-medium text-[#65676b] hover:underline" onClick={() => setExpanded(true)}>
          {t('marketingHub.studio.social.more')}
        </button>
      ) : null}
    </p>
  );
}

function Carousel({ media, alt, square }: { media: string[]; alt: string; square: boolean }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const current = Math.min(index, media.length - 1);
  return (
    <div className={cn('relative w-full overflow-hidden bg-[#efefef]', square ? 'aspect-square' : 'aspect-[4/3]')}>
      <img src={media[current]} alt={alt} loading="lazy" className="size-full object-cover" />
      {media.length > 1 ? (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
            {current + 1}/{media.length}
          </span>
          {current > 0 ? (
            <button
              type="button"
              aria-label={t('marketingHub.studio.social.previousPhoto')}
              onClick={() => setIndex(current - 1)}
              className="absolute left-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-black shadow"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
          ) : null}
          {current < media.length - 1 ? (
            <button
              type="button"
              aria-label={t('marketingHub.studio.social.nextPhoto')}
              onClick={() => setIndex(current + 1)}
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-black shadow"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          ) : null}
          <span className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1" aria-hidden="true">
            {media.map((url, dot) => (
              <span key={url} className={cn('size-1.5 rounded-full', dot === current ? 'bg-[#0095f6]' : 'bg-white/70')} />
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
}

function FacebookGrid({ media, alt }: { media: string[]; alt: string }) {
  if (media.length === 1) return <img src={media[0]} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />;
  const rest = media.length - 3;
  return (
    <div className={cn('grid gap-0.5', media.length === 2 ? 'grid-cols-2' : 'grid-cols-2 grid-rows-2')}>
      {media.slice(0, 3).map((url, index) => (
        <div key={url} className={cn('relative overflow-hidden bg-[#efefef]', media.length > 2 && index === 0 ? 'row-span-2' : 'aspect-square')}>
          <img src={url} alt={index === 0 ? alt : ''} loading="lazy" className="size-full object-cover" />
          {index === 2 && rest > 0 ? (
            <span className="absolute inset-0 grid place-items-center bg-black/45 text-2xl font-semibold text-white">+{rest}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function NoPhoto({ required }: { required: boolean }) {
  const { t } = useTranslation();
  if (!required) return null;
  return (
    <div className="grid aspect-square w-full place-items-center bg-[#fafafa] p-6 text-center text-sm text-[#737373]">
      <span className="space-y-2">
        <ImageOff aria-hidden="true" className="mx-auto size-8" />
        <span className="block">{t('marketingHub.studio.social.photoRequired')}</span>
      </span>
    </div>
  );
}

export function SocialPostPreview({ platform, creative, accountName, username }: SocialPostPreviewProps) {
  const { t } = useTranslation();
  const text = caption(creative);
  const media = creative.mediaUrls ?? [];
  const handle = (username ?? accountName).replace(/\s+/g, '').toLowerCase() || 'casazen';
  const alt = t('marketingHub.studio.social.photoAlt', { name: accountName });
  const avatar = (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-9 shrink-0 place-items-center text-xs font-bold text-white',
        platform === 'linkedin' ? 'rounded-md bg-[#0a66c2]' : 'rounded-full bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#515bd4]',
        platform === 'facebook' && 'bg-none bg-[#1877f2]',
      )}
    >
      {initials(accountName)}
    </span>
  );

  if (platform === 'instagram') {
    return (
      <article data-testid="social-preview-instagram" className="mx-auto w-full max-w-[420px] overflow-hidden rounded-xl bg-white text-[#0f1419] shadow-sm ring-1 ring-black/10">
        <header className="flex items-center gap-2.5 px-3 py-2.5">
          {avatar}
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{handle}</span>
          <MoreHorizontal aria-hidden="true" className="size-5" />
        </header>
        {media.length > 0 ? <Carousel media={media} alt={alt} square /> : <NoPhoto required />}
        <div className="flex items-center gap-4 px-3 pt-3" aria-hidden="true">
          <Heart className="size-6" />
          <MessageCircle className="size-6" />
          <Send className="size-6" />
          <Bookmark className="ml-auto size-6" />
        </div>
        <div className="space-y-1 px-3 pb-3 pt-2">
          {text ? <CaptionText text={text} platform="instagram" lead={handle} /> : null}
          <p className="text-[11px] uppercase tracking-wide text-[#737373]">{t('marketingHub.studio.social.now')}</p>
        </div>
      </article>
    );
  }

  if (platform === 'facebook') {
    return (
      <article data-testid="social-preview-facebook" className="mx-auto w-full max-w-[500px] overflow-hidden rounded-xl bg-white text-[#050505] shadow-sm ring-1 ring-black/10">
        <header className="flex items-center gap-2.5 px-4 pt-3">
          {avatar}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold">{accountName}</span>
            <span className="flex items-center gap-1 text-xs text-[#65676b]">
              {t('marketingHub.studio.social.now')} · <Globe aria-hidden="true" className="size-3" />
            </span>
          </span>
          <MoreHorizontal aria-hidden="true" className="size-5 text-[#65676b]" />
        </header>
        <div className="px-4 py-3">{text ? <CaptionText text={text} platform="facebook" /> : null}</div>
        {media.length > 0 ? <FacebookGrid media={media} alt={alt} /> : null}
        <div className="mx-4 flex items-center justify-around border-t border-[#ced0d4] py-1 text-sm font-semibold text-[#65676b]" aria-hidden="true">
          <span className="flex items-center gap-1.5 py-2"><ThumbsUp className="size-4" />{t('marketingHub.studio.social.like')}</span>
          <span className="flex items-center gap-1.5 py-2"><MessageCircle className="size-4" />{t('marketingHub.studio.social.comment')}</span>
          <span className="flex items-center gap-1.5 py-2"><Share2 className="size-4" />{t('marketingHub.studio.social.share')}</span>
        </div>
      </article>
    );
  }

  return (
    <article data-testid="social-preview-linkedin" className="mx-auto w-full max-w-[550px] overflow-hidden rounded-lg bg-white text-[rgba(0,0,0,0.9)] shadow-sm ring-1 ring-black/10">
      <header className="flex items-start gap-2.5 px-4 pt-3">
        {avatar}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{accountName}</span>
          <span className="block text-xs text-[rgba(0,0,0,0.6)]">{t('marketingHub.studio.social.page')}</span>
          <span className="flex items-center gap-1 text-xs text-[rgba(0,0,0,0.6)]">
            {t('marketingHub.studio.social.now')} · <Globe aria-hidden="true" className="size-3" />
          </span>
        </span>
        <MoreHorizontal aria-hidden="true" className="size-5 text-[rgba(0,0,0,0.6)]" />
      </header>
      <div className="px-4 py-3">{text ? <CaptionText text={text} platform="linkedin" /> : null}</div>
      {media.length > 0 ? <Carousel media={media} alt={alt} square={false} /> : null}
      <div className="mx-3 flex items-center justify-between border-t border-black/10 py-1 text-xs font-semibold text-[rgba(0,0,0,0.6)] sm:text-sm" aria-hidden="true">
        <span className="flex items-center gap-1 px-2 py-2.5"><ThumbsUp className="size-4" />{t('marketingHub.studio.social.recommend')}</span>
        <span className="flex items-center gap-1 px-2 py-2.5"><MessageCircle className="size-4" />{t('marketingHub.studio.social.comment')}</span>
        <span className="flex items-center gap-1 px-2 py-2.5"><Repeat2 className="size-4" />{t('marketingHub.studio.social.repost')}</span>
        <span className="flex items-center gap-1 px-2 py-2.5"><Send className="size-4" />{t('marketingHub.studio.social.send')}</span>
      </div>
    </article>
  );
}
