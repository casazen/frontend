import type { i18n as I18n, TFunction } from 'i18next';
import {
  Bath,
  Clapperboard,
  Flower2,
  Heart,
  History,
  Hourglass,
  Landmark,
  Leaf,
  Martini,
  Mountain,
  Music,
  Palette,
  Plane,
  RotateCcw,
  ShoppingBag,
  Snowflake,
  Sun,
  Tag,
  Trees,
  Trophy,
  Umbrella,
  UserPlus,
  Users,
  Wine,
  type LucideIcon,
} from 'lucide-react';
import type { CalmTone } from '@/components/shared/calm/calm-tone';

const CATEGORY_PREFIX = 'marketingStudio.category.';

export const INTEREST_ICONS: Readonly<Record<string, LucideIcon>> = {
  music: Music,
  cinema: Clapperboard,
  sport: Trophy,
  'food-and-wine': Wine,
  nature: Trees,
  art: Palette,
  history: Landmark,
  beach: Umbrella,
  mountain: Mountain,
  wellness: Bath,
  shopping: ShoppingBag,
  nightlife: Martini,
};

export const INTEREST_KEYS = Object.keys(INTEREST_ICONS);

export const SEASON_ICONS: Readonly<Record<string, LucideIcon>> = { winter: Snowflake, spring: Flower2, summer: Sun, autumn: Leaf };

export const STAGE_LOOKS: Readonly<Record<string, { icon: LucideIcon; tone: CalmTone }>> = {
  upcoming: { icon: Plane, tone: 'success' },
  first: { icon: UserPlus, tone: 'info' },
  new: { icon: UserPlus, tone: 'info' },
  returning: { icon: RotateCcw, tone: 'neutral' },
  loyal: { icon: Heart, tone: 'warning' },
  lost: { icon: History, tone: 'info' },
  noStay: { icon: Hourglass, tone: 'neutral' },
};

export const DEFAULT_STAGE_LOOK = { icon: Users, tone: 'neutral' as CalmTone };

export const interestIcon = (interest: string): LucideIcon => (Object.hasOwn(INTEREST_ICONS, interest) ? INTEREST_ICONS[interest] : Tag);

export function categoryLabel(t: TFunction, i18n: I18n, key: string): string {
  return i18n.exists(CATEGORY_PREFIX + key) ? t(CATEGORY_PREFIX + key) : t('marketingHub.guestCategories.unknown');
}

// An interest is either one of the known codes or a word the host typed, which is shown as it was written.
export function interestLabel(t: TFunction, i18n: I18n, interest: string): string {
  return i18n.exists(CATEGORY_PREFIX + interest) ? t(CATEGORY_PREFIX + interest) : interest;
}

// A typed name of a known interest («Montagna») is stored as its code, so the AI suggestions and the other screens recognise it.
export function interestOfText(t: TFunction, text: string): string {
  const typed = text.trim().toLocaleLowerCase();
  return INTEREST_KEYS.find((key) => key === typed || t(CATEGORY_PREFIX + key).toLocaleLowerCase() === typed) ?? text.trim();
}

export const sameInterest = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

export const includesInterest = (list: readonly string[], interest: string) => list.some((item) => sameInterest(item, interest));
