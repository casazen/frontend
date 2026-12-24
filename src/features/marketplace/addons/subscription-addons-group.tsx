import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { delegationKey } from '@/queries/use-fiscal-delegation';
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
import { ACCOUNT_BILLING_PATH, toBillingReturnPath } from '@/lib/billing-routes';
import { ORG_ADDONS_QUERY_KEY, useBillingPlans, useBillingSubscription, useOrgAddons } from '@/queries/use-billing';
import type { BillingSubscription } from '@/types';
import { MarketplaceCards, MarketplaceGroup, MarketplaceGroupError } from '../components/marketplace-group';
import { MarketplaceNotice } from '../components/marketplace-notice';
import { AddonCard } from './addon-card';
import { AddonLabel } from './addon-label';
import { AddonPurchaseDialog } from './addon-purchase-dialog';
import { AddonTopUps } from './addon-top-ups';

// Raising the number of VAT numbers keeps SDI among the enabled add-ons: the purchase is applied once the subscription covers them.
function isApplied(data: BillingSubscription | undefined, pending: { code: string; vatCount?: number }) {
  return data?.enabledAddons?.includes(pending.code) === true && (pending.vatCount == null || (data.vatCount ?? 0) >= pending.vatCount);
}

// The first offer sold the AI as two add-ons: both open the same module, which the subscription lists as «ai».
const AI_CODES = ['ai', 'messages-ai', 'ai-agents'];

export function SubscriptionAddonsGroup() {
  const { t } = useTranslation();
  const addons = useOrgAddons();
  const { contexts } = useWorkspace();
  const profile = useCommercialProfile();
  const planPath = usePlanPagePath();
  const client = useQueryClient();
  const [chosenCode, setChosenCode] = useState<string>();
  const [pending, setPending] = useState<{ code: string; vatCount?: number }>();
  const pendingCode = pending?.code;
  const [timedOut, setTimedOut] = useState(false);
  const [doneCode, setDoneCode] = useState<string>();
  const plans = useBillingPlans();
  const mayManage = isOrgBillingAdmin(contexts);
  const subscription = useBillingSubscription({
    enabled: mayManage,
    pollInterval: data => pending && !isApplied(data, pending) && !timedOut ? CHECKOUT_CONFIRM_POLL_MS : false,
  });
  const activated = !!pending && isApplied(subscription.data, pending);
  const base31 = (subscription.data?.commercialCatalog ?? profile?.commercialCatalog) === 4;
  const goToPlan = !base31 && subscription.data?.planTier === 'Agency';
  const billingPath = base31 && hasAccountBillingPage(contexts) ? ACCOUNT_BILLING_PATH : planPath;
  const pricesIncludeVat = plans.data?.[0]?.pricesIncludeVat;
  const offers = addons.data?.map(addon => subscription.data?.enabledAddons?.includes(addon.code)
    ? { ...addon, state: 'active' as const, reason: null }
    : addon);
  const chosen = offers?.find(addon => addon.code === chosenCode && (addon.state === 'available' || (base31 && addon.code === 'sdi')));
  const module = (codes: readonly string[]) => {
    const found = offers?.filter(item => codes.includes(item.code)) ?? [];
    const active = found.some(item => item.state === 'active' || item.includedInPlan) ||
      codes.some(code => subscription.data?.enabledAddons?.includes(code));
    return { offered: active || found.some(item => item.reason !== 'not_offered'), active };
  };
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
    void Promise.all([
      client.invalidateQueries({ queryKey: ME_QUERY_KEY }),
      client.invalidateQueries({ queryKey: ORG_ADDONS_QUERY_KEY }),
      client.invalidateQueries({ queryKey: ENTITLEMENT_QUERY_KEY }),
    ]).then(() => {
      setDoneCode(pendingCode);
      setPending(current => current?.code === pendingCode ? undefined : current);
    });
  }, [activated, pendingCode, client]);

  if (addons.data?.length === 0) return null;

  return (
    <MarketplaceGroup id="subscriptionAddons">
      {addons.isPending ? (
        <SkeletonLine lines={2} label={t('marketplace.addons.loading')} />
      ) : !offers ? (
        <MarketplaceGroupError onRetry={() => void addons.refetch()} />
      ) : (
        <div role="group" aria-labelledby="marketplace-modules" className="space-y-2.5">
          <AddonLabel id="marketplace-modules">{t('marketplace.addons.modulesTitle')}</AddonLabel>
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
        </div>
      )}
      {mayManage && offers ? (
        <AddonTopUps ai={module(AI_CODES)} sdi={module(['sdi'])} quotaBased={base31} returnPath={toBillingReturnPath(billingPath ?? '')} />
      ) : null}
      {pendingCode && !activated ? (
        <MarketplaceNotice
          tone={timedOut ? 'warning' : 'info'}
          icon={timedOut ? undefined : Clock}
          role="status"
          testId="marketplace-addon-payment"
          action={timedOut ? (
            <Button type="button" variant="outline" size="sm" onClick={() => {
              setTimedOut(false);
              void subscription.refetch();
            }}>{t('commercial.checkPayment')}</Button>
          ) : null}
        >
          {t(timedOut ? 'marketplace.addons.paymentPending' : 'commercial.addonProcessing')}
        </MarketplaceNotice>
      ) : null}
      {doneCode && !pendingCode ? (
        <MarketplaceNotice tone="success" role="status" testId="marketplace-addon-done">
          {t('marketplace.addons.dialog.done', { name: t(`commercial.addons.${doneCode}.title`) })}
        </MarketplaceNotice>
      ) : null}
      {offers ? <p className="text-xs text-muted-foreground max-md:sr-only" data-testid="marketplace-addons-billing-note">{t('marketplace.addons.billingNote')}</p> : null}
      {chosen && subscription.data && !goToPlan ? (
        <AddonPurchaseDialog
          key={chosen.code}
          addon={chosen}
          name={t(`commercial.addons.${chosen.code}.title`)}
          subscription={subscription.data}
          pricesIncludeVat={pricesIncludeVat}
          refreshing={addons.isFetching || subscription.isFetching}
          vatBased={base31 && chosen.code === 'sdi'}
          onProcessing={(code, vatCount) => { setTimedOut(false); setDoneCode(undefined); setPending({ code, vatCount }); }}
          onClose={() => setChosenCode(undefined)}
        />
      ) : null}
    </MarketplaceGroup>
  );
}
