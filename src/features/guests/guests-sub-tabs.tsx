import { useTranslation } from 'react-i18next';
import { RouteTabs } from '@/components/ui/route-tabs';
import { useCanOpenEntry } from '@/hooks/use-can-open-entry';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

export const GUESTS_PATH = '/app/short-rent/guests';
const MERGE_PATH = '/app/short-rent/crm/merge';

/**
 * The tabs of the tab «Ospiti» of CRM e marketing (the product owner, 2026-12-19): the list and the duplicate cards, under the tabs
 * of the section. Only where the guests are a tab of CRM e marketing, and only when there is more than the list.
 */
export function GuestsSubTabs() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const canOpenMerge = useCanOpenEntry(MERGE_PATH);
  if (!flags.unifiedNavigation || !flags.crmMarketing || !canOpenMerge) return null;
  return (
    <RouteTabs
      label={t('guests.tabs.label')}
      items={[
        { label: t('guests.tabs.list'), href: GUESTS_PATH, testId: 'guests-tab-list' },
        { label: t('nav.crmMerge'), href: MERGE_PATH, testId: 'guests-tab-merge' },
      ]}
    />
  );
}
