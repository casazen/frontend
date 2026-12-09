import type { MarketingChannel, MarketingCreative } from '@/api/marketing-studio.api';
import type { SocialPlatform } from '@/api/marketing-social.api';

// Mirror of MarketingChannelRules in the backend, which decides: these limits only warn while the host types.
export const SUBJECT_MAX = 200;
export const HEADLINE_MAX = 160;
export const PREHEADER_MAX = 150;
export const CTA_MAX = 60;
export const INSTRUCTION_MAX = 1000;

export const isEmailChannel = (channel: string): boolean => channel === 'email' || channel === 'newsletter';
export const isSocialChannel = (channel: string): channel is SocialPlatform =>
  channel === 'instagram' || channel === 'facebook' || channel === 'linkedin';

export function captionMax(channel: string): number {
  if (channel === 'instagram') return 2200;
  if (channel === 'linkedin') return 3000;
  if (channel === 'facebook') return 5000;
  return 20000;
}

export function hashtagsMax(channel: string): number {
  if (channel === 'instagram') return 30;
  if (channel === 'facebook' || channel === 'linkedin') return 10;
  return 0;
}

export function mediaMax(channel: string): number {
  if (channel === 'instagram' || channel === 'facebook') return 10;
  if (channel === 'linkedin') return 9;
  if (isEmailChannel(channel)) return 1;
  return 0;
}

export function normalizeHashtag(value: string): string {
  return Array.from(value.trim().replace(/^#+/, ''))
    .filter((char) => /[\p{L}\p{N}_]/u.test(char))
    .join('');
}

export function caption(creative: MarketingCreative): string {
  const tags = creative.hashtags ?? [];
  const credits = (creative.credits ?? []).join('\n');
  return [creative.headline.trim(), creative.body.trim(), creative.callToAction.trim(), tags.length > 0 ? tags.map((tag) => '#' + tag).join(' ') : '', credits]
    .filter(Boolean)
    .join('\n\n');
}

export const EMPTY_CREATIVE: MarketingCreative = {
  headline: '',
  preheader: '',
  body: '',
  hashtags: [],
  callToAction: '',
  mediaUrls: [],
  html: null,
};

export function creativeOf(content: MarketingCreative | null | undefined, body: string): MarketingCreative {
  return content ? { ...EMPTY_CREATIVE, ...content, hashtags: content.hashtags ?? [], mediaUrls: content.mediaUrls ?? [] } : { ...EMPTY_CREATIVE, body };
}

export type StudioIssue = 'captionTooLong' | 'tooManyHashtags' | 'photoRequired' | 'tooManyPhotos' | 'bodyRequired' | 'subjectRequired';

export function issuesOf(channel: MarketingChannel | string, subject: string, creative: MarketingCreative, platforms: readonly string[] = [channel]): StudioIssue[] {
  const issues: StudioIssue[] = [];
  const media = creative.mediaUrls ?? [];
  if (!subject.trim()) issues.push('subjectRequired');
  if (!creative.body.trim() && !creative.html) issues.push('bodyRequired');
  if (isSocialChannel(channel)) {
    const text = caption(creative);
    if (platforms.some((platform) => text.length > captionMax(platform))) issues.push('captionTooLong');
    if (platforms.some((platform) => (creative.hashtags ?? []).length > hashtagsMax(platform))) issues.push('tooManyHashtags');
    if (platforms.includes('instagram') && media.length === 0) issues.push('photoRequired');
  }
  if (platforms.some((platform) => media.length > mediaMax(platform))) issues.push('tooManyPhotos');
  return issues;
}

export function sameCreative(a: MarketingCreative, b: MarketingCreative): boolean {
  return JSON.stringify(creativeOf(a, a.body)) === JSON.stringify(creativeOf(b, b.body));
}

// The visual editor stores paragraphs as HTML; plain text from the AI or the text box becomes paragraphs the same way the backend does.
export function paragraphsHtml(text: string): string {
  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escape(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
