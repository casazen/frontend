import type { CalmTone } from '@/components/shared/calm/calm-tone';

export type ChannelKind = 'email' | 'social' | 'ads';

export function channelKind(channel: string): ChannelKind {
  if (channel === 'email' || channel === 'newsletter') return 'email';
  if (channel === 'instagram' || channel === 'facebook' || channel === 'linkedin') return 'social';
  return 'ads';
}

const TONES: Record<ChannelKind, CalmTone> = { email: 'neutral', social: 'info', ads: 'warning' };

export const channelToneOf = (channel: string): CalmTone => (channel === 'newsletter' ? 'success' : TONES[channelKind(channel)]);
