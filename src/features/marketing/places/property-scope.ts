import type { TFunction } from 'i18next';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMarketingSettings } from '@/queries/marketing-settings';
import { useDirectPublishingOnly } from '../social/use-direct-publishing';

export const ALL_HOMES = 'all';
// A content about an event or the host's brand: the server gives it neither the photos nor the facts of any home.
export const NO_HOME = 'brand';

export type ApiSubjectKind = typeof NO_HOME;

export const isAllHomes = (choice: string | null | undefined) => choice === ALL_HOMES;

export const isNoHome = (choice: string | null | undefined) => choice === NO_HOME;

export const isHome = (choice: string | null | undefined): choice is string => Boolean(choice) && !isAllHomes(choice) && !isNoHome(choice);

// What the API takes: a home's id, or null for a content of all the homes or of no home; an empty choice is no home yet.
export function apiPropertyId(choice: string | null | undefined): string | null {
  return isHome(choice) ? choice : null;
}

export function apiSubject(choice: string | null | undefined): ApiSubjectKind | null {
  return isNoHome(choice) ? NO_HOME : null;
}

// The choice a stored content stands for: its home, «no home» when the server kept that subject, otherwise all the homes.
export function choiceOf(content: { propertyId: string | null; subjectKind?: string | null }): string {
  return content.propertyId ?? (content.subjectKind === NO_HOME ? NO_HOME : ALL_HOMES);
}

// What a list shows for a campaign's place: its home, «no home» for an event or the brand, otherwise all the homes.
export function scopeLabel(campaign: { propertyId: string | null; propertyName?: string | null; subjectKind?: string | null }, t: TFunction): string {
  if (campaign.propertyId) return campaign.propertyName ?? t('marketingViewer.row.oneHome');
  return campaign.subjectKind === NO_HOME ? t('marketingViewer.row.noHome') : t('marketingViewer.row.allHomes');
}

function useOrgWideMarketing(): boolean {
  const { flags } = useFeatureFlags();
  const direct = useDirectPublishingOnly();
  const settings = useMarketingSettings(!direct);
  return !direct && flags.marketingAllHomes && settings.data !== undefined && settings.data.canEdit !== false;
}

// A content of all the homes reaches every guest of the org, so the server accepts it only from who manages the whole org: the
// option is offered on the same terms, and only when there is more than one home to speak about.
export function useAllHomesAllowed(homeCount: number): boolean {
  return useOrgWideMarketing() && homeCount >= 2;
}

// A content of no home reaches the same guests as one of all the homes, on the same terms, but makes sense with a single home too.
export function useNoHomeAllowed(homeCount: number): boolean {
  return useOrgWideMarketing() && homeCount >= 1;
}
