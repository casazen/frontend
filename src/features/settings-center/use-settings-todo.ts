import { useTranslation } from 'react-i18next';
import { isOrgProfileIncomplete } from '@/features/settings/organization/org-profile';
import { useOrgSettings } from '@/features/settings/organization/use-org-settings';
import { isPaymentsMissing, useConnectPayments } from '@/features/settings/use-connect-payments';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useSettingsCenter } from './use-settings-center';

export interface SettingsTodoItem {
  id: string;
  title: string;
  detail: string;
  where: string;
  to: string;
}

/** What the agency still has to complete, with the page that fixes it: only signals the API already gives. */
export function useSettingsTodo(): { items: SettingsTodoItem[] } {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const center = useSettingsCenter();
  const admin = isOrgBillingAdmin(contexts);
  const listed = (id: string) => center.sections.some((section) => section.pages.some((page) => page.def.id === id));
  const org = useOrgSettings(admin && listed('agency'));
  const payments = useConnectPayments(admin && listed('payments.online'));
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
  return { items };
}
