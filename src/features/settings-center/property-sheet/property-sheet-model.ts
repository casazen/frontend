import { SETTINGS_ROOT } from '@/config/unified-navigation';
import type { PropertyCompleteness, PropertySectionStatus, PropertySheetSection } from '@/types/property-sheet.types';

/** The sections of the sheet in the address (`/app/settings/properties/:id/:section`) and their key in the completeness of the API. */
export const SHEET_SECTIONS = [
  { slug: 'general', key: 'general', icon: 'Home' },
  { slug: 'texts', key: 'texts', icon: 'Languages' },
  { slug: 'photos', key: 'photos', icon: 'Image' },
  { slug: 'spaces', key: 'spaces', icon: 'BedDouble' },
  { slug: 'amenities', key: 'amenities', icon: 'ListChecks' },
  { slug: 'pricing', key: 'pricing', icon: 'Tag' },
  { slug: 'house-rules', key: 'houseRules', icon: 'Clock' },
  { slug: 'access', key: 'access', icon: 'KeyRound' },
  { slug: 'owner', key: 'owner', icon: 'TrendingUp' },
  { slug: 'compliance', key: 'compliance', icon: 'Shield' },
  { slug: 'cleaning', key: 'operations', icon: 'Sparkles' },
  { slug: 'messages', key: 'messages', icon: 'MessageSquare' },
  { slug: 'channels', key: 'channels', icon: 'Cable' },
  { slug: 'history', key: null, icon: 'History' },
] as const satisfies readonly { slug: string; key: PropertySheetSection | null; icon: string }[];

export type SheetSectionSlug = (typeof SHEET_SECTIONS)[number]['slug'];

export function isSheetSection(value: string | undefined): value is SheetSectionSlug {
  return SHEET_SECTIONS.some((section) => section.slug === value);
}

export function propertySheetPath(propertyId: string, section: SheetSectionSlug = 'general'): string {
  return `${SETTINGS_ROOT}/properties/${encodeURIComponent(propertyId)}/${section}`;
}

/** The steps of the first-configuration wizard, opened again for a property that is already live, land on their section. */
export const WIZARD_STEP_SECTIONS: Record<string, SheetSectionSlug> = {
  base: 'general',
  descriptions: 'texts',
  rules: 'house-rules',
  amenities: 'amenities',
  prices: 'pricing',
  photos: 'photos',
  channels: 'channels',
};

/** The tabs of the operational page of a property that were configuration. */
export const DETAIL_TAB_SECTIONS: Record<string, SheetSectionSlug> = {
  info: 'general',
  photos: 'photos',
  ical: 'channels',
  ota: 'channels',
  documents: 'compliance',
};

/** Where today's editor of a section is, until the section is edited in the sheet itself. */
export const SECTION_EDITORS: Partial<Record<SheetSectionSlug, (propertyId: string) => string>> = {
  texts: (id) => wizard(id, 'descriptions'),
  photos: (id) => wizard(id, 'photos'),
  spaces: (id) => wizard(id, 'base'),
  amenities: (id) => wizard(id, 'amenities'),
  pricing: (id) => `/app/short-rent/properties/${encodeURIComponent(id)}/pricing`,
  'house-rules': (id) => wizard(id, 'rules'),
  channels: (id) => `/app/short-rent/properties/${encodeURIComponent(id)}?tab=ical`,
  cleaning: () => `${SETTINGS_ROOT}/operations/suppliers`,
  access: () => `${SETTINGS_ROOT}/guests/access-codes`,
  messages: () => `${SETTINGS_ROOT}/operations/routines`,
  owner: (id) => `/app/account/owners?propertyId=${encodeURIComponent(id)}`,
};

function wizard(id: string, step: string) {
  return `/app/short-rent/properties/create?propertyId=${encodeURIComponent(id)}&step=${step}&from=settings`;
}

export interface SectionState {
  status: PropertySectionStatus | null;
  count: number | null;
  missing: string[];
}

export function sectionState(completeness: PropertyCompleteness | undefined, key: PropertySheetSection | null): SectionState {
  const found = key ? completeness?.sections.find((section) => section.key === key) : undefined;
  return { status: found?.status ?? null, count: found?.count ?? null, missing: found?.missing ?? [] };
}

export const SHORT_CODE_PATTERN = /^[A-Z0-9]{2,4}$/;
export const PLANNER_NAME_MAX = 24;

export function normalizeShortCode(value: string): string {
  return value.trim().toUpperCase();
}

export const MISSING_CODES = [
  'name', 'address', 'max_guests', 'short_code', 'description', 'photos_min_5', 'rooms', 'amenities', 'nightly_rate',
  'check_in_time', 'check_out_time', 'access_fields', 'owner', 'cin', 'alloggiati_credentials', 'cleaning_setup', 'channel_connected',
] as const;

/** The i18n key of a missing item; a code added later by the API reads as a generic "something to complete". */
export function missingKey(code: string): string {
  return (MISSING_CODES as readonly string[]).includes(code) ? `propertySheet.missing.${code}` : 'propertySheet.missing.other';
}
