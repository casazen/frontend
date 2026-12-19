import { useFeatureFlags } from '@/hooks/use-feature-flags';

export const PUBLIC_SITE_TOKENS_ATTRIBUTE = 'data-public-tokens';

export function usePublicSiteTokens(): boolean {
  return useFeatureFlags().flags.publicSiteTokens;
}
