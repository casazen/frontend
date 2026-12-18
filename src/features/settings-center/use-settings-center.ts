import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { isFeatureRuleEnabled, type FeatureFlags } from '@/config/feature-flags';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled, type AppContextKey } from '@/config/route-manifest';
import type { ContextBootstrapDto } from '@/api/contexts';
import { commercialModuleForPath, commercialRouteAllowed, hasCommercialModule } from '@/features/onboarding/commercial-access';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import type { UserDetail } from '@/types';
import {
  SETTINGS_PAGES,
  SETTINGS_SECTION_IDS,
  settingsPageKeys,
  settingsPagePath,
  type SettingsPageDef,
  type SettingsSectionId,
} from './settings-catalog';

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

export interface SettingsSectionView {
  id: SettingsSectionId;
  title: string;
  description: string;
  pages: SettingsPageView[];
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
    if (!hasEntryPermission(entry, reach.hasPermission) || !isEntryFeatureEnabled(entry, reach.flags)) return null;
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

export function buildSettingsCenter(t: TFunction, reach: Reach) {
  const sections: SettingsSectionView[] = [];
  const notIncluded: SettingsPageView[] = [];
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
        synonyms: splitSynonyms(t, keys.synonymsKey),
        state,
        module: state === 'notIncluded' ? pageModule(def, reach) : null,
      };
      if (state === 'notIncluded') notIncluded.push(view);
      else pages.push(view);
    }
    if (pages.length > 0) {
      sections.push({ id, title: t(`settingsCenter.sections.${id}.title`), description: t(`settingsCenter.sections.${id}.description`), pages });
    }
  }
  return { sections, notIncluded };
}

export function useSettingsCenter() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const profile = useCommercialProfile();
  return useMemo(() => buildSettingsCenter(t, { contexts, hasPermission, flags, profile }), [t, contexts, hasPermission, flags, profile]);
}

export interface SettingsSearchResult {
  page: SettingsPageView;
  sectionTitle: string;
  matchedSynonym: string | null;
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Title, section and description first; the words of other software are a match of their own, so the result can say what was found. */
export function searchSettings(query: string, center: ReturnType<typeof buildSettingsCenter>, sectionTitle: (id: SettingsSectionId) => string): SettingsSearchResult[] {
  const needle = normalize(query);
  if (needle.length < 2) return [];
  const pages = [...center.sections.flatMap((section) => section.pages), ...center.notIncluded];
  const results: SettingsSearchResult[] = [];
  for (const page of pages) {
    const section = sectionTitle(page.def.section);
    const direct = [page.title, section, page.description].some((text) => normalize(text).includes(needle));
    const synonym = direct ? null : page.synonyms.find((term) => normalize(term).includes(needle));
    if (direct || synonym) results.push({ page, sectionTitle: section, matchedSynonym: synonym ?? null });
  }
  return results;
}
