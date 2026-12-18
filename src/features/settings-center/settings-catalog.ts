import type { ComponentType } from 'react';
import type { FeatureFlagRule } from '@/config/feature-flags';
import type { AppContextKey } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';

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
  'subscription',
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
  subscription: 'CreditCard',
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
  /** Pages that only list where to go: the sheets of the properties. */
  href?: string;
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
  page('agency', 'people', { source: '/app/account/people' }),
  page('agency', 'roles', { source: '/app/account/people/roles' }),
  page('agency', 'property-access', { source: '/app/account/properties' }),
  page('agency', 'activity', { source: '/app/account/people/activities' }),
  page('agency', 'mandates', {
    billingAdmin: true,
    flag: 'ownerMandateRepresentation',
    render: async () => ({ default: (await import('@/features/account/agency-mandates')).AgencyMandates }),
  }),
  page('agency', 'privacy', {
    billingAdmin: true,
    render: async () => ({ default: (await import('@/features/account/account-privacy-section')).AccountPrivacySection }),
  }),

  page('properties', '', {
    permission: shortRent('property.read'),
    render: async () => ({ default: (await import('./pages/property-sheets-page')).PropertySheetsPage }),
  }),

  page('channels', '', { source: '/app/short-rent/channels' }),
  page('channels', 'channel-manager', { source: '/app/short-rent/integrations/octorate' }),
  page('channels', 'ota', { source: '/app/short-rent/ota' }),
  page('channels', 'commissions', { source: '/app/account/channel-commissions' }),

  page('bookings', 'flow', { source: '/app/short-rent/bookings/flow' }),

  page('guests', 'portal', { source: '/app/short-rent/settings/guest-portal' }),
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
    render: async () => ({ default: (await import('./pages/default-sender-page')).DefaultSenderPage }),
  }),
  page('compliance', 'cin', { source: '/app/short-rent/compliance/cin' }),

  page('payments', 'online', { source: '/app/short-rent/settings/payments' }),
  page('payments', 'tax-profile', { source: '/app/short-rent/fiscal/wizard' }),
  page('payments', 'invoicing', { source: '/app/short-rent/fiscal/setup' }),

  page('owners', 'settlement-rules', { source: '/app/account/owner-settlement' }),
  page('owners', 'companies', { source: '/app/account/settlement-companies' }),

  page('operations', 'suppliers', { source: '/app/short-rent/trusted-suppliers' }),
  page('operations', 'backups', {
    billingAdmin: true,
    flag: 'supplierRequestBackups',
    render: async () => ({ default: (await import('@/features/settings/organization/service-request-backups-setting')).ServiceRequestBackupsSetting }),
  }),
  page('operations', 'routines', { source: '/app/short-rent/automations' }),

  page('communication', 'whatsapp', { source: '/app/short-rent/settings/whatsapp' }),
  page('communication', 'ai', { source: '/app/short-rent/settings/ai' }),
  page('communication', 'assistant', { source: '/app/short-rent/settings/assistant' }),
  page('communication', 'marketing', { source: '/app/short-rent/settings/marketing' }),

  page('website', '', { source: '/app/short-rent/vetrina' }),
  page('website', 'appearance', { source: '/app/short-rent/settings/site-appearance' }),
  page('website', 'domain', { source: '/app/short-rent/settings/domain' }),
  page('website', 'embed', { source: '/app/short-rent/settings/embed' }),
  page('website', 'documents', { source: '/app/short-rent/settings/site-documents' }),

  page('subscription', '', { source: '/app/account/billing' }),
  page('subscription', 'referrals', { source: '/app/short-rent/settings/invitations' }),
];

export const PERSONAL_PAGES = [
  { id: 'me', path: `${SETTINGS_ROOT}/me` },
  { id: 'notifications', path: `${SETTINGS_ROOT}/me/notifications` },
] as const;

export function settingsPagePath(def: Pick<SettingsPageDef, 'section' | 'slug'>): string {
  return def.slug ? `${SETTINGS_ROOT}/${def.section}/${def.slug}` : `${SETTINGS_ROOT}/${def.section}`;
}

export function findSettingsPage(section: string | undefined, slug: string | undefined): SettingsPageDef | undefined {
  return SETTINGS_PAGES.find((def) => def.section === section && def.slug === (slug ?? ''));
}

export function isSettingsSection(value: string | undefined): value is SettingsSectionId {
  return SETTINGS_SECTION_IDS.includes(value as SettingsSectionId);
}

/** The i18n keys of a page: its title, its one-line description and the words other software used for it (search only). */
export function settingsPageKeys(def: Pick<SettingsPageDef, 'id'>) {
  const key = def.id.replace(/\./g, '_').replace(/-/g, '_');
  return {
    titleKey: `settingsCenter.pages.${key}.title`,
    descriptionKey: `settingsCenter.pages.${key}.description`,
    synonymsKey: `settingsCenter.pages.${key}.synonyms`,
  };
}
