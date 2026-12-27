import type { ComponentType } from 'react';
import type { FeatureFlagRule } from '@/config/feature-flags';
import type { AppContextKey } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { AGENTS_PATH, CONNECTED_ASSISTANT_PATH } from '@/features/agents/agents-paths';

export const SETTINGS_SECTION_IDS = [
  'agency',
  'properties',
  'channels',
  'bookings',
  'guests',
  'compliance',
  'payments',
  'owners',
  'operations',
  'communication',
  'website',
  'integrations',
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];

export const SETTINGS_SECTION_ICONS: Record<SettingsSectionId, string> = {
  agency: 'Building',
  properties: 'Home',
  channels: 'Cable',
  bookings: 'Tags',
  guests: 'DoorOpen',
  compliance: 'Landmark',
  payments: 'Receipt',
  owners: 'HandCoins',
  operations: 'Wrench',
  communication: 'Sparkles',
  website: 'Globe',
  integrations: 'Plug',
};

type Loader = () => Promise<{ default: ComponentType }>;

/**
 * One page of Impostazioni. `source` is the manifest page whose editor is shown here (one editor, one canonical address): its
 * context, permissions, flag and plan module decide who sees the page. A page without `source` brings its own component
 * (`render`) and its own rule (`flag`, `module`, `permission`, `billingAdmin`).
 */
export interface SettingsPageDef {
  id: string;
  section: SettingsSectionId;
  slug: string;
  source?: string;
  render?: Loader;
  flag?: FeatureFlagRule;
  module?: string;
  permission?: { context: AppContextKey; name: string };
  billingAdmin?: boolean;
  /** A work page of its area (the booking site of Affitti brevi): Impostazioni lists it and opens it at its own address, never a copy. */
  workPage?: boolean;
  /** The page has a title of its own, longer than its name in the menu (i18n key `heading`). */
  ownHeading?: boolean;
  hideIntro?: boolean;
  /** Words the search knows only while the flag is on: what is off leaves no trace. */
  flagSynonyms?: { flag: FeatureFlagRule; id: string };
}

const page = (section: SettingsSectionId, slug: string, rest: Omit<SettingsPageDef, 'id' | 'section' | 'slug'>): SettingsPageDef => ({
  id: slug ? `${section}.${slug}` : section,
  section,
  slug,
  ...rest,
});

const shortRent = (name: string) => ({ context: 'short-rent' as const, name });

export const SETTINGS_PAGES: SettingsPageDef[] = [
  page('agency', '', {
    billingAdmin: true,
    render: async () => ({ default: (await import('./pages/agency-details-page')).AgencyDetailsPage }),
  }),
  page('agency', 'mandates', {
    billingAdmin: true,
    flag: 'ownerMandateRepresentation',
    render: async () => ({ default: (await import('@/features/account/agency-mandates')).AgencyMandates }),
  }),
  page('agency', 'privacy', {
    billingAdmin: true,
    render: async () => ({ default: (await import('@/features/account/account-privacy-section')).AccountPrivacySection }),
  }),

  page('properties', 'groups', {
    billingAdmin: true,
    flag: 'plannerCompact',
    permission: shortRent('property.read'),
    render: async () => ({ default: (await import('./pages/property-groups-page')).PropertyGroupsPage }),
  }),
  page('properties', 'defaults', {
    billingAdmin: true,
    flag: ['propertyGeneralDetails', 'propertyStartingValues'],
    render: async () => ({ default: (await import('./pages/property-defaults-page')).PropertyDefaultsPage }),
  }),
  page('properties', 'bulk', {
    billingAdmin: true,
    flag: 'propertyStartingValues',
    permission: shortRent('property.write'),
    render: async () => ({ default: (await import('./pages/property-bulk-page')).PropertyBulkPage }),
  }),

  page('channels', '', { source: '/app/short-rent/channels' }),
  page('channels', 'channel-manager', { source: '/app/short-rent/integrations/channel-manager', ownHeading: true }),
  page('channels', 'ota', { source: '/app/short-rent/ota' }),
  page('channels', 'commissions', { source: '/app/account/channel-commissions' }),

  page('bookings', 'flow', { source: '/app/short-rent/bookings/flow' }),
  page('bookings', 'pricing', {
    billingAdmin: true,
    flag: 'propertyStartingValues',
    render: async () => ({ default: (await import('./pages/pricing-rules-page')).PricingRulesPage }),
  }),
  page('bookings', 'revenue-strategy', {
    billingAdmin: true,
    flag: 'revenueStrategy',
    module: 'ai',
    permission: shortRent('property.write'),
    render: async () => ({ default: (await import('./pages/revenue-strategy-page')).RevenueStrategyPage }),
  }),
  page('bookings', 'labels', {
    billingAdmin: true,
    flag: 'bookingLabels',
    permission: shortRent('booking.read'),
    render: async () => ({ default: (await import('./pages/booking-labels-page')).BookingLabelsPage }),
  }),

  page('guests', 'portal', { source: '/app/short-rent/settings/guest-portal' }),
  page('guests', 'house-guide', { source: '/app/short-rent/settings/house-guide' }),
  page('guests', 'extras', {
    billingAdmin: true,
    flag: 'guestPortal',
    permission: shortRent('guestportal.manage'),
    render: async () => ({ default: (await import('./pages/guest-extras-settings-page')).GuestExtrasSettingsPage }),
  }),
  page('guests', 'journey', {
    billingAdmin: true,
    flag: 'stayJourney',
    render: async () => ({ default: (await import('./pages/stay-journey-settings-page')).StayJourneySettingsPage }),
  }),
  page('guests', 'identity', {
    billingAdmin: true,
    module: 'identification',
    render: async () => ({ default: (await import('./pages/identity-settings-page')).IdentitySettingsPage }),
  }),
  page('guests', 'access-codes', { source: '/app/short-rent/compliance/identification' }),

  page('compliance', 'portals', {
    billingAdmin: true,
    module: 'compliance',
    permission: shortRent('property.read'),
    render: async () => ({ default: (await import('@/features/account/agency-portals-page')).AgencyPortalsPage }),
  }),
  page('compliance', 'sender', {
    billingAdmin: true,
    module: 'compliance',
    flag: 'institutionalSenderSettings',
    ownHeading: true,
    render: async () => ({ default: (await import('./pages/default-sender-page')).DefaultSenderPage }),
  }),
  page('compliance', 'cin', { source: '/app/short-rent/compliance/cin' }),
  page('compliance', 'tourist-tax', {
    billingAdmin: true,
    module: 'compliance',
    permission: shortRent('property.read'),
    render: async () => ({ default: (await import('./pages/tourist-tax-settings-page')).TouristTaxSettingsPage }),
  }),

  page('payments', 'online', { source: '/app/short-rent/settings/payments' }),
  page('payments', 'tax-profile', { source: '/app/short-rent/fiscal/wizard' }),
  page('payments', 'invoicing', { source: '/app/short-rent/fiscal/setup' }),
  page('payments', 'e-invoicing', {
    billingAdmin: true,
    module: 'sdi',
    flag: { all: ['fiscalDocumentIssuance', 'sdiSubmission'] },
    render: async () => ({ default: (await import('./pages/e-invoicing-settings-page')).EInvoicingSettingsPage }),
  }),

  page('owners', 'settlement-rules', { source: '/app/account/owner-settlement', ownHeading: true }),
  page('owners', 'companies', { source: '/app/account/settlement-companies' }),
  page('owners', 'portal', {
    billingAdmin: true,
    flag: 'ownerPortalVisibility',
    render: async () => ({ default: (await import('./pages/owner-portal-settings-page')).OwnerPortalSettingsPage }),
  }),

  page('operations', 'suppliers', { source: '/app/short-rent/trusted-suppliers' }),
  page('operations', 'backups', {
    billingAdmin: true,
    flag: 'supplierRequestBackups',
    render: async () => ({ default: (await import('@/features/settings/organization/service-request-backups-setting')).ServiceRequestBackupsSetting }),
  }),
  page('operations', 'routines', { source: '/app/short-rent/automations' }),
  page('operations', 'cleaning', {
    billingAdmin: true,
    permission: shortRent('property.read'),
    render: async () => ({ default: (await import('./pages/cleaning-settings-page')).CleaningSettingsPage }),
  }),
  page('operations', 'agents', { source: AGENTS_PATH, hideIntro: true, flagSynonyms: { flag: 'agentBrowser', id: 'connectedSites' } }),

  page('communication', 'whatsapp', { source: '/app/short-rent/settings/whatsapp' }),
  page('communication', 'ai', { source: '/app/short-rent/settings/ai', ownHeading: true }),
  page('communication', 'assistant', { source: '/app/short-rent/settings/assistant' }),
  page('communication', 'marketing', { source: '/app/short-rent/settings/marketing' }),

  page('website', '', { source: '/app/short-rent/vetrina', workPage: true }),
  page('website', 'appearance', { source: '/app/short-rent/settings/site-appearance' }),
  page('website', 'domain', { source: '/app/short-rent/settings/domain' }),
  page('website', 'embed', { source: '/app/short-rent/settings/embed' }),
  page('website', 'documents', { source: '/app/short-rent/settings/site-documents' }),

  page('integrations', 'assistant', { source: CONNECTED_ASSISTANT_PATH }),
];

/**
 * Pages that show or manage records are pages of Amministrazione, not settings (the product owner, 2026-12-18): Impostazioni only
 * links to them, in the strip «Pagine in Amministrazione» and, for `section`, in a line of that section.
 */
export interface AdministrationLinkDef {
  id: 'people' | 'properties' | 'activity' | 'subscription';
  path: string;
  section?: SettingsSectionId;
}

export const ADMINISTRATION_LINKS: AdministrationLinkDef[] = [
  { id: 'people', path: '/app/account/people', section: 'agency' },
  { id: 'properties', path: '/app/account/properties', section: 'properties' },
  { id: 'activity', path: '/app/account/people/activities' },
  { id: 'subscription', path: '/app/account/billing' },
];

export function settingsPagePath(def: Pick<SettingsPageDef, 'section' | 'slug' | 'source' | 'workPage'>): string {
  if (def.workPage && def.source) return def.source;
  return def.slug ? `${SETTINGS_ROOT}/${def.section}/${def.slug}` : `${SETTINGS_ROOT}/${def.section}`;
}

export function findSettingsPage(section: string | undefined, slug: string | undefined): SettingsPageDef | undefined {
  return SETTINGS_PAGES.find((def) => def.section === section && def.slug === (slug ?? ''));
}

export function isSettingsSection(value: string | undefined): value is SettingsSectionId {
  return SETTINGS_SECTION_IDS.includes(value as SettingsSectionId);
}

/** The i18n keys of a page: its title, its one-line description and the words other software used for it (search only). */
export function settingsPageKeys(def: Pick<SettingsPageDef, 'id' | 'ownHeading'>) {
  const key = def.id.replace(/\./g, '_').replace(/-/g, '_');
  return {
    titleKey: `settingsCenter.pages.${key}.title`,
    descriptionKey: `settingsCenter.pages.${key}.description`,
    synonymsKey: `settingsCenter.pages.${key}.synonyms`,
    introKey: `settingsCenter.pages.${key}.intro`,
    notIncludedKey: `settingsCenter.pages.${key}.notIncluded`,
    headingKey: `settingsCenter.pages.${key}.${def.ownHeading ? 'heading' : 'title'}`,
  };
}
