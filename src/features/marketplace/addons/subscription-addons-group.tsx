import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SkeletonLine } from '@/components/ui/skeleton';
import { usePlanPagePath } from '@/hooks/use-billing-context';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useOrgAddons } from '@/queries/use-billing';
import { useEntitlement } from '@/queries/use-users';
import type { OrgAddon } from '@/types';
import { MarketplaceCards, MarketplaceGroup, MarketplaceGroupError } from '../components/marketplace-group';
import { AddonCard } from './addon-card';
import { AddonPurchaseDialog } from './addon-purchase-dialog';

export function SubscriptionAddonsGroup() {
  const { t } = useTranslation();
  const addons = useOrgAddons();
  const entitlement = useEntitlement();
  const { contexts } = useWorkspace();
  const planPath = usePlanPagePath();
  const [chosen, setChosen] = useState<OrgAddon | null>(null);

  if (addons.data?.length === 0) return null;

  return (
    <MarketplaceGroup id="subscriptionAddons">
      {addons.isPending ? (
        <SkeletonLine lines={2} label={t('marketplace.addons.loading')} className="pt-2" />
      ) : !addons.data ? (
        <MarketplaceGroupError onRetry={() => void addons.refetch()} />
      ) : (
        <MarketplaceCards>
          {addons.data.map((addon) => (
            <AddonCard key={addon.code} addon={addon} mayBuy={isOrgBillingAdmin(contexts)} planPath={planPath} onChoose={setChosen} />
          ))}
        </MarketplaceCards>
      )}
      {chosen ? (
        <AddonPurchaseDialog
          key={chosen.code}
          addon={chosen}
          name={t(`commercial.addons.${chosen.code}.title`)}
          properties={entitlement.data?.usage.properties ?? 1}
          onClose={() => setChosen(null)}
        />
      ) : null}
    </MarketplaceGroup>
  );
}
