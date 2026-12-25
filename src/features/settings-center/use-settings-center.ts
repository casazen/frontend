import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { isFeatureRuleEnabled, type FeatureFlags } from '@/config/feature-flags';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled, isEntryReplaced, type AppContextKey } from '@/config/route-manifest';
import type { ContextBootstrapDto } from '@/api/contexts';
import { commercialModuleForPath, commercialRouteAllowed, hasCommercialModule } from '@/features/onboarding/commercial-access';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import type { UserDetail } from '@/types';
import {
  ADMINISTRATION_LINKS,
  SETTINGS_PAGES,
  SETTINGS_SECTION_IDS,
  settingsPageKeys,
  settingsPagePath,
  type AdministrationLinkDef,
  type SettingsPageDef,
  type SettingsSectionId,
} from './settings-catalog';
import { SHEET_SECTIONS, propertySheetPath, type SheetSectionSlug } from './property-sheet/property-sheet-model';

/**
 * `available` opens the editor; `notIncluded` is a page of a module the plan does not include, shown only to the billing
 * administrators with «Vedi il piano» and no field; a page whose flag is off, whose context is not granted or whose permission
 * is missing is not listed at all.
 */
export type SettingsPageState = 'available' | 'notIncluded';

export interface SettingsPageView {
  def: SettingsPageDef;
  path: string;
  title: string;
  description: string;
  synonyms: string[];
  state: SettingsPageState;
  module: string | null;
}

export interface AdministrationLinkView {
  def: AdministrationLinkDef;
  path: string;
  title: string;
  description: string;
  synonyms: string[];
}

export interface SettingsSectionView {
  id: SettingsSectionId;
  title: string;
  description: string;
  pages: SettingsPageView[];
  administration?: AdministrationLinkView;
}

interface Reach {
  contexts: readonly ContextBootstrapDto[];
  hasPermission: (context: AppContextKey, permission: string) => boolean;
  flags: Partial<FeatureFlags>;
  profile: Pick<UserDetail, 'workspaceSubscriptionActive' | 'commercialEnabledAddons'> | null | undefined;
}

function hasContext(reach: Reach, context: AppContextKey) {
  return reach.contexts.some((item) => item.contextKey === context);
}

export function settingsPageState(def: SettingsPageDef, reach: Reach): SettingsPageState | null {
  const billingAdmin = isOrgBillingAdmin(reach.contexts);
  if (def.billingAdmin && !billingAdmin) return null;
  if (!isFeatureRuleEnabled(reach.flags, def.flag)) return null;
  if (def.permission && (!hasContext(reach, def.permission.context) || !reach.hasPermission(def.permission.context, def.permission.name))) return null;
  let module = def.module ?? null;
  if (def.source) {
    const entry = getManifestEntry(def.source);
    if (!entry || !hasContext(reach, entry.context)) return null;
    // Long rent is for internal use only: its pages never reach a customer's settings, even when an old context still carries them.
    if (entry.context === 'long-rent') return null;
    if (!hasEntryPermission(entry, reach.hasPermission) || !isEntryFeatureEnabled(entry, reach.flags) || isEntryReplaced(entry, reach.flags)) return null;
    if (!commercialRouteAllowed(reach.profile, entry.path)) module = commercialModuleForPath(entry.path) ?? 'subscription';
    else module = null;
  } else if (module && hasCommercialModule(reach.profile, module)) {
    module = null;
  }
  if (!module) return 'available';
  return billingAdmin ? 'notIncluded' : null;
}

export function pageModule(def: SettingsPageDef, reach: Reach): string | null {
  if (def.source) {
    const entry = getManifestEntry(def.source);
    return entry && !commercialRouteAllowed(reach.profile, entry.path) ? commercialModuleForPath(entry.path) : null;
  }
  return def.module && !hasCommercialModule(reach.profile, def.module) ? def.module : null;
}

function splitSynonyms(t: TFunction, key: string): string[] {
  return t(key).split(',').map((term) => term.trim()).filter(Boolean);
}

function pageSynonyms(t: TFunction, def: SettingsPageDef, flags: Reach['flags']): string[] {
  const own = splitSynonyms(t, settingsPageKeys(def).synonymsKey);
  const { flagSynonyms: more } = def;
  return more && isFeatureRuleEnabled(flags, more.flag) ? [...own, ...splitSynonyms(t, `settingsCenter.flagSynonyms.${more.id}`)] : own;
}

function canOpenAdministrationPage(def: AdministrationLinkDef, reach: Reach): boolean {
  const entry = getManifestEntry(def.path);
  return !!entry && hasContext(reach, entry.context) && hasEntryPermission(entry, reach.hasPermission)
    && isEntryFeatureEnabled(entry, reach.flags) && commercialRouteAllowed(reach.profile, entry.path);
}

export function buildAdministrationLinks(t: TFunction, reach: Reach): AdministrationLinkView[] {
  return ADMINISTRATION_LINKS.filter((def) => canOpenAdministrationPage(def, reach)).map((def) => ({
    def,
    path: def.path,
    title: t(`settingsCenter.administration.links.${def.id}.title`),
    description: t(`settingsCenter.administration.links.${def.id}.description`),
    synonyms: splitSynonyms(t, `settingsCenter.administration.links.${def.id}.synonyms`),
  }));
}

export function buildSettingsCenter(t: TFunction, reach: Reach) {
  const sections: SettingsSectionView[] = [];
  const notIncluded: SettingsPageView[] = [];
  const administration = buildAdministrationLinks(t, reach);
  for (const id of SETTINGS_SECTION_IDS) {
    const pages: SettingsPageView[] = [];
    for (const def of SETTINGS_PAGES.filter((item) => item.section === id)) {
      const state = settingsPageState(def, reach);
      if (!state) continue;
      const keys = settingsPageKeys(def);
      const view: SettingsPageView = {
        def,
        path: settingsPagePath(def),
        title: t(keys.titleKey),
        description: t(keys.descriptionKey),
        synonyms: pageSynonyms(t, def, reach.flags),
        state,
        module: state === 'notIncluded' ? pageModule(def, reach) : null,
      };
      if (state === 'notIncluded') notIncluded.push(view);
      else pages.push(view);
    }
    const link = administration.find((item) => item.def.section === id);
    if (pages.length > 0 || link) {
      sections.push({
        id,
        title: t(`settingsCenter.sections.${id}.title`),
        description: t(`settingsCenter.sections.${id}.description`),
        pages,
        ...(link ? { administration: link } : {}),
      });
    }
  }
  return { sections, notIncluded, administration };
}

export function useSettingsCenter() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const profile = useCommercialProfile();
  return useMemo(() => buildSettingsCenter(t, { contexts, hasPermission, flags, profile }), [t, contexts, hasPermission, flags, profile]);
}

export interface SettingsSearchResult {
  key: string;
  path: string;
  title: string;
  description: string;
  place: string;
  notIncluded: boolean;
  matchedSynonym: string | null;
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Title, section and description first; the words of other software are a match of their own, so the result can say what was found.
 * The pages of Amministrazione are found too, under their own place, so the words of the previous software still lead somewhere.
 */
export function searchSettings(
  query: string,
  center: ReturnType<typeof buildSettingsCenter>,
  sectionTitle: (id: SettingsSectionId) => string,
  administrationTitle = '',
): SettingsSearchResult[] {
  const needle = normalize(query);
  if (needle.length < 2) return [];
  const candidates = [
    ...[...center.sections.flatMap((section) => section.pages), ...center.notIncluded].map((page) => ({
      key: page.def.id, path: page.path, title: page.title, description: page.description, synonyms: page.synonyms,
      place: sectionTitle(page.def.section), notIncluded: page.state === 'notIncluded',
    })),
    ...center.administration.map((link) => ({
      key: `administration.${link.def.id}`, path: link.path, title: link.title, description: link.description, synonyms: link.synonyms,
      place: administrationTitle, notIncluded: false,
    })),
  ];
  const results: SettingsSearchResult[] = [];
  for (const { synonyms, ...candidate } of candidates) {
    const direct = [candidate.title, candidate.place, candidate.description].some((text) => text && normalize(text).includes(needle));
    const synonym = direct ? null : synonyms.find((term) => normalize(term).includes(needle));
    if (direct || synonym) results.push({ ...candidate, matchedSynonym: synonym ?? null });
  }
  return results;
}

export interface SearchableProperty {
  id: string;
  name: string;
  shortCode?: string | null;
}

// The settings of a property that answer the same need as a section of the agency: «invio schedine» finds the compliance of each property too.
const SHEET_TOPICS: Partial<Record<SheetSectionSlug, SettingsSectionId>> = {
  compliance: 'compliance',
  access: 'guests',
  cleaning: 'operations',
  channels: 'channels',
  pricing: 'bookings',
  messages: 'communication',
};

const PROPERTIES_PER_TOPIC = 3;

/**
 * The pages of the sheet of each property: the general page of a property found by name or short code, and the section of the first
 * properties whose topic the agency results already matched or whose title holds the words.
 */
export function searchPropertySheets(
  query: string,
  properties: readonly SearchableProperty[],
  sheetTitle: (slug: SheetSectionSlug) => string,
  matched: readonly SettingsSearchResult[],
  labels: { place: string; title: (property: string, section: string) => string },
): SettingsSearchResult[] {
  const needle = normalize(query);
  if (needle.length < 2 || properties.length === 0) return [];
  const results: SettingsSearchResult[] = [];
  const add = (property: SearchableProperty, slug: SheetSectionSlug) => {
    const key = `property.${property.id}.${slug}`;
    if (results.some((result) => result.key === key)) return;
    results.push({
      key,
      path: propertySheetPath(property.id, slug),
      title: labels.title(property.name, sheetTitle(slug)),
      description: '',
      place: labels.place,
      notIncluded: false,
      matchedSynonym: null,
    });
  };
  for (const property of properties) {
    if ([property.name, property.shortCode ?? ''].some((text) => text && normalize(text).includes(needle))) add(property, 'general');
  }
  const matchedSections = new Set(matched.map((result) => result.key.split('.')[0]));
  for (const section of SHEET_SECTIONS) {
    const topic = SHEET_TOPICS[section.slug];
    if ((topic && matchedSections.has(topic)) || normalize(sheetTitle(section.slug)).includes(needle)) {
      properties.slice(0, PROPERTIES_PER_TOPIC).forEach((property) => add(property, section.slug));
    }
  }
  return results;
}
