import type { GeneratedContent, MarketingCreative } from '@/api/marketing-studio.api';
import { channelKind } from '../channel-kind';
import { caption } from '../studio/channel-rules';

export type AdCopyLabel = 'headline' | 'text' | 'callToAction' | 'keywords' | 'link';

// Instagram does not turn a link in a caption into a link, so only Facebook and LinkedIn carry the public page.
const LINKS_IN_CAPTION: ReadonlySet<string> = new Set(['facebook', 'linkedin']);

function creativeOf(asset: GeneratedContent, creative?: MarketingCreative | null): MarketingCreative {
  const source = creative ?? asset.content;
  if (source) return source;
  return { headline: '', preheader: '', body: asset.body, hashtags: [], callToAction: '', mediaUrls: [], html: null };
}

// What the host pastes on a social network or in an ads manager: only the public words. The internal title of the content and the API
// address that counts the click stay out; the link is the public page, tagged so the page reports the visit itself.
export function publicCopy(
  asset: GeneratedContent,
  label: (field: AdCopyLabel) => string,
  creative?: MarketingCreative | null,
  platform: string = asset.channel,
): string {
  const content = creativeOf(asset, creative);
  const link = asset.publicUrl ?? '';
  if (channelKind(asset.channel) === 'ads') {
    const lines: [AdCopyLabel, string][] = [
      ['headline', content.headline.trim()],
      ['text', content.body.trim()],
      ['callToAction', content.callToAction.trim()],
      ['keywords', asset.keywords?.trim() ?? ''],
      ['link', link],
    ];
    return lines
      .filter(([, value]) => value.length > 0)
      .map(([field, value]) => `${label(field)}: ${value}`)
      .join('\n');
  }
  const text = caption(content);
  return LINKS_IN_CAPTION.has(platform) && link ? `${text}\n\n${link}` : text;
}
