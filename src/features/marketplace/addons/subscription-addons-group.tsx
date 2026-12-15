import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CHECKOUT_CONFIRM_POLL_MS, CHECKOUT_CONFIRM_TIMEOUT_MS, isPaidStatus } from '@/features/billing/billing-utils';
import { ENTITLEMENT_QUERY_KEY } from '@/queries/use-users';
import { ME_QUERY_KEY } from '@/lib/onboarding-gate';
import { useTranslation } from 'react-i18next';
import { SkeletonLine } from '@/components/ui/skeleton';
import { usePlanPagePath } from '@/hooks/use-billing-context';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { hasAccountBillingPage, isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { ORG_ADDONS_QUERY_KEY, useBillingPlans, useBillingSubscription, useOrgAddons } from '@/queries/use-billing';
import { MarketplaceCards, MarketplaceGroup, MarketplaceGroupError } from '../components/marketplace-group';
import { AddonCard } from './addon-card';
import { AddonPurchaseDialog } from './addon-purchase-dialog';

export function SubscriptionAddonsGroup() {
  const { t } = useTranslation();
  const addons = useOrgAddons();
  const { contexts } = useWorkspace();
  const profile = useCommercialProfile();
  const planPath = usePlanPagePath();
  const client = useQueryClient();
  const [chosenCode, setChosenCode] = useState<string>();
  const [pendingCode, setPendingCode] = useState<string>();
  const [timedOut, setTimedOut] = useState(false);
  const plans = useBillingPlans();
  const mayManage = isOrgBillingAdmin(contexts);
  const subscription = useBillingSubscription({
    enabled: mayManage,
    pollInterval: data => pendingCode && !data?.enabledAddons?.includes(pendingCode) && !timedOut ? CHECKOUT_CONFIRM_POLL_MS : false,
  });
  const activated = !!pendingCode && subscription.data?.enabledAddons?.includes(pendingCode) === true;
  const base31 = (subscription.data?.commercialCatalog ?? profile?.commercialCatalog) === 4;
  const goToPlan = base31 || subscription.data?.planTier === 'Agency';
  const billingPath = base31 && hasAccountBillingPage(contexts) ? ACCOUNT_BILLING_PATH : planPath;
  const pricesIncludeVat = plans.data?.[0]?.pricesIncludeVat;
  const offers = addons.data?.map(addon => subscription.data?.enabledAddons?.includes(addon.code)
    ? { ...addon, state: 'active' as const, reason: null }
    : addon);
  const chosen = offers?.find(addon => addon.code === chosenCode && addon.state === 'available');
  useEffect(() => {
    if (!pendingCode || timedOut || activated) return;
    const timeout = window.setTimeout(() => setTimedOut(true), CHECKOUT_CONFIRM_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [pendingCode, timedOut, activated]);
  useEffect(() => {
    if (!activated || !pendingCode) return;
    if (pendingCode === 'fiscal' || pendingCode === 'sdi') {
      void client.invalidateQueries({ queryKey: delegationKey(false) });
    }
    toast.success(t('marketplace.addons.dialog.done', { name: t(`commercial.addons.${pendingCode}.title`) }));
    void Promise.all([
      client.invalidateQueries({ queryKey: ME_QUERY_KEY }),
      client.invalidateQueries({ queryKey: ORG_ADDONS_QUERY_KEY }),
      client.invalidateQueries({ queryKey: ENTITLEMENT_QUERY_KEY }),
    ]).then(() => setPendingCode(code => code === pendingCode ? undefined : code));
  }, [activated, pendingCode, t, client]);

  if (addons.data?.length === 0) return null;

  return (
    <MarketplaceGroup id="subscriptionAddons">
      {addons.isPending ? (
        <SkeletonLine lines={2} label={t('marketplace.addons.loading')} className="pt-2" />
      ) : !offers ? (
        <MarketplaceGroupError onRetry={() => void addons.refetch()} />
      ) : (
        <MarketplaceCards>
          {offers.map((addon) => (
            <AddonCard key={addon.code} addon={addon} mayBuy={mayManage} planPath={billingPath}
              pricesIncludeVat={pricesIncludeVat}
              goToPlan={goToPlan} base31={base31}
              disabled={!!pendingCode || !subscription.data || !isPaidStatus(subscription.data.status) ||
                ((addon.pricePerPropertyMonthly ?? 0) > 0 && !subscription.data.billablePropertyCount)}
              onChoose={offer => setChosenCode(offer.code)} />
          ))}
        </MarketplaceCards>
      )}
      {pendingCode && !activated && <p role="status">{t(timedOut ? 'commercial.addonDelayed' : 'commercial.addonProcessing')}</p>}
      {pendingCode && timedOut && !activated && <Button variant="outline" onClick={() => {
        setTimedOut(false);
        void subscription.refetch();
      }}>{t('commercial.checkPayment')}</Button>}
      {chosen && subscription.data && !goToPlan ? (
        <AddonPurchaseDialog
          key={chosen.code}
          addon={chosen}
          name={t(`commercial.addons.${chosen.code}.title`)}
          subscription={subscription.data}
          pricesIncludeVat={pricesIncludeVat}
          refreshing={addons.isFetching || subscription.isFetching}
          onProcessing={code => { setTimedOut(false); setPendingCode(code); }}
          onClose={() => setChosenCode(undefined)}
        />
      ) : null}
    </MarketplaceGroup>
  );
}
