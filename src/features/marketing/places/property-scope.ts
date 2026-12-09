import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMarketingSettings } from '@/queries/marketing-settings';

export const ALL_HOMES = 'all';

export const isAllHomes = (choice: string | null | undefined) => choice === ALL_HOMES;

// What the API takes: a home's id, or null for a content of all the homes; an empty choice is no home yet.
export function apiPropertyId(choice: string | null | undefined): string | null {
  return !choice || choice === ALL_HOMES ? null : choice;
}

// A content of all the homes reaches every guest of the org, so the server accepts it only from who manages the whole org: the
// option is offered on the same terms, and only when there is more than one home to speak about.
export function useAllHomesAllowed(homeCount: number): boolean {
  const { flags } = useFeatureFlags();
  const settings = useMarketingSettings();
  return flags.marketingAllHomes && settings.data !== undefined && settings.data.canEdit !== false && homeCount >= 2;
}
