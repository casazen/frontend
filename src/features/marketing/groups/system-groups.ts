import { CalendarCheck, Globe, Home, Mail, Sun, Users, Wallet, type LucideIcon } from 'lucide-react';
import type { CalmTone } from '@/components/shared/calm/calm-tone';
import type { Segment, SystemGroupTheme } from '@/types/campaign.types';

export const SYSTEM_THEMES: readonly SystemGroupTheme[] = ['moment', 'trip', 'spend', 'channel', 'season', 'homes', 'contacts'];

export const THEME_LOOK: Record<SystemGroupTheme, { icon: LucideIcon; tone: CalmTone }> = {
  moment: { icon: CalendarCheck, tone: 'success' },
  trip: { icon: Users, tone: 'info' },
  spend: { icon: Wallet, tone: 'warning' },
  channel: { icon: Globe, tone: 'neutral' },
  season: { icon: Sun, tone: 'warning' },
  homes: { icon: Home, tone: 'neutral' },
  contacts: { icon: Mail, tone: 'info' },
};

// The ready-made groups the campaign goals recommend, as the system groups that replace them: the wizard picks the group the server keeps
// instead of creating a copy of its rules.
const SYSTEM_KEY_OF_RECIPE: Record<string, string> = {
  recent: 'recent60',
  first: 'firstTime',
  returning: 'returning',
  loyal: 'loyal',
  lost: 'lost',
  upcoming: 'upcoming',
};

export const systemKeyOfRecipe = (recipeId: string | null | undefined): string | undefined =>
  recipeId ? SYSTEM_KEY_OF_RECIPE[recipeId] : undefined;

export const isSystemGroup = (segment: Segment): boolean => Boolean(segment.isSystem ?? segment.systemKey);

export function themeOf(segment: Segment): SystemGroupTheme {
  return segment.theme && SYSTEM_THEMES.includes(segment.theme) ? segment.theme : 'moment';
}

export function systemGroupsByTheme(segments: readonly Segment[]): Array<{ theme: SystemGroupTheme; groups: Segment[] }> {
  const system = segments.filter(isSystemGroup);
  return SYSTEM_THEMES.map((theme) => ({ theme, groups: system.filter((segment) => themeOf(segment) === theme) })).filter((item) => item.groups.length > 0);
}

export const groupPath = (segmentId: string) => `/app/short-rent/crm/segments/${encodeURIComponent(segmentId)}`;
