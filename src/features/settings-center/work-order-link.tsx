import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { workspaceViewKey } from '@/components/layout/app-shell-context';
import { OrderPanel } from '@/features/dashboard/components/order-panel';
import { useWorkOrder } from '@/features/dashboard/components/use-work-order';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { useCurrentUser } from '@/queries/use-users';

/** The order of the work of the Cruscotto, with the same panel the Cruscotto opens. */
export function WorkOrderLink() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { contexts } = useWorkspace();
  const { org, user } = useCurrentUser();
  const phone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);
  const shown = flags.dashboardPlanner && flags.dashboardTodayCards && contexts.some((item) => item.contextKey === 'short-rent');
  const { order, ready, failed, save } = useWorkOrder(user?.id ? workspaceViewKey(user.id, org?.id ?? null, 'short-rent') : null, shown);
  if (!shown || !ready) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="settings-work-order"
        className="block w-full rounded-lg px-2 py-2 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block font-semibold">{t('automationMore.order.settings')}</span>
        <span className="block text-muted-foreground">{t('automationMore.order.settingsHint')}</span>
      </button>
      <OrderPanel open={open} order={order} phone={phone} failed={failed} onChange={save} onClose={() => setOpen(false)} />
    </>
  );
}
