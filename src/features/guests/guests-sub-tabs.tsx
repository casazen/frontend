import { useTranslation } from 'react-i18next';
import { RouteTabs } from '@/components/ui/route-tabs';
import { useCanOpenEntry } from '@/hooks/use-can-open-entry';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

export const GUESTS_PATH = '/app/short-rent/guests';
const MERGE_PATH = '/app/short-rent/crm/merge';
export const CONSENTS_PATH = '/app/short-rent/crm/consents';

/**
 * The tabs of the tab «Ospiti» of CRM e marketing (the product owner, 2026-12-19): the list, the duplicate cards and the consents, under
 * the tabs of the section. Only where the guests are a tab of CRM e marketing, and only when there is more than the list.
 */
export function GuestsSubTabs() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const canOpenMerge = useCanOpenEntry(MERGE_PATH);
  const canOpenConsents = useCanOpenEntry(CONSENTS_PATH);
  if (!flags.unifiedNavigation || !flags.crmMarketing || (!canOpenMerge && !canOpenConsents)) return null;
  return (
    <RouteTabs
      label={t('guests.tabs.label')}
      items={[
        { label: t('guests.tabs.list'), href: GUESTS_PATH, testId: 'guests-tab-list' },
        ...(canOpenMerge ? [{ label: t('nav.crmMerge'), href: MERGE_PATH, testId: 'guests-tab-merge' }] : []),
        ...(canOpenConsents ? [{ label: t('nav.crmConsents'), href: CONSENTS_PATH, testId: 'guests-tab-consents' }] : []),
      ]}
    />
  );
}
