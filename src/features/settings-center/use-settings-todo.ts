import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { settingsSectionsApi, type SettingsSectionStatus } from '@/api/settings-sections.api';
import { isOrgProfileIncomplete } from '@/features/settings/organization/org-profile';
import { useOrgSettings } from '@/features/settings/organization/use-org-settings';
import { isPaymentsMissing, useConnectPayments } from '@/features/settings/use-connect-payments';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { canManageSettings } from './settings-access';
import { useSettingsCenter } from './use-settings-center';

export interface SettingsTodoItem {
  id: string;
  title: string;
  detail: string;
  where: string;
  to: string;
}

export const SETTINGS_SECTIONS_QUERY_KEY = ['settings', 'sections'] as const;

interface SectionSignal {
  section: string;
  code: string;
  id: string;
  page: string;
  to: string;
  whereKey: string;
}

// The codes of `toComplete` the hub can explain; an unknown code is left out rather than shown without a way to fix it.
const SECTION_SIGNALS: SectionSignal[] = [
  { section: 'compliance', code: 'cin', id: 'cin', page: 'compliance.cin', to: `${SETTINGS_ROOT}/compliance/cin`, whereKey: 'settingsCenter.todo.cin.where' },
  { section: 'compliance', code: 'alloggiati_credentials', id: 'alloggiati', page: 'compliance.portals', to: `${SETTINGS_ROOT}/compliance/portals`, whereKey: 'settingsCenter.todo.alloggiati.where' },
  { section: 'properties', code: 'description', id: 'descriptions', page: '', to: '/app/account/properties', whereKey: 'settingsCenter.todo.descriptions.where' },
];

export function sectionTodoItems(t: TFunction, sections: readonly SettingsSectionStatus[], listed: (id: string) => boolean): SettingsTodoItem[] {
  return SECTION_SIGNALS.filter((signal) => (!signal.page || listed(signal.page))
    && sections.some((section) => section.key === signal.section && section.toComplete?.includes(signal.code)))
    .map((signal) => ({
      id: signal.id,
      title: t(`settingsCenter.todo.${signal.id}.title`),
      detail: t(`settingsCenter.todo.${signal.id}.detail`),
      where: t(signal.whereKey),
      to: signal.to,
    }));
}

/** What the agency still has to complete, with the page that fixes it: only signals the API already gives. */
export function useSettingsTodo(enabled = true): { items: SettingsTodoItem[] } {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const center = useSettingsCenter();
  const admin = enabled && isOrgBillingAdmin(contexts);
  const listed = (id: string) => center.sections.some((section) => section.pages.some((page) => page.def.id === id));
  const org = useOrgSettings(admin && listed('agency'));
  const payments = useConnectPayments(admin && listed('payments.online'));
  const sections = useQuery({
    queryKey: SETTINGS_SECTIONS_QUERY_KEY,
    queryFn: () => settingsSectionsApi.list(),
    enabled: enabled && !!flags.unifiedNavigation && canManageSettings(hasPermission),
    retry: false,
    staleTime: 60_000,
  });
  const items: SettingsTodoItem[] = [];
  if (org.data && isOrgProfileIncomplete({ name: org.data.name ?? '', slug: org.data.slug ?? '' })) {
    items.push({
      id: 'agency',
      title: t('settingsCenter.todo.agency.title'),
      detail: t('settingsCenter.todo.agency.detail'),
      where: t('settingsCenter.sections.agency.title'),
      to: `${SETTINGS_ROOT}/agency`,
    });
  }
  if (payments.status !== undefined && isPaymentsMissing(payments)) {
    items.push({
      id: 'payments',
      title: t('settingsCenter.todo.payments.title'),
      detail: t('settingsCenter.todo.payments.detail'),
      where: t('settingsCenter.sections.payments.title'),
      to: `${SETTINGS_ROOT}/payments/online`,
    });
  }
  if (Array.isArray(sections.data?.sections)) items.push(...sectionTodoItems(t, sections.data.sections, listed));
  return { items };
}
