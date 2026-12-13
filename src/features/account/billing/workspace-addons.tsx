import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { useTranslation } from 'react-i18next';
import { BillingApi } from '@/api/billing.api';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { CHECKOUT_CONFIRM_POLL_MS, CHECKOUT_CONFIRM_TIMEOUT_MS, getErrorCode, redirectToStripe } from '@/features/billing/billing-utils';
import { addonsForTier, allowsExtras, applicableAddons, type CommercialAddon } from '@/features/onboarding/commercial-model';
import { getProblemMessage } from '@/lib/api-errors';
import { ME_QUERY_KEY } from '@/lib/onboarding-gate';
import { BILLING_SUBSCRIPTION_QUERY_KEY } from '@/queries/use-billing';
import type { BillingSubscription, RentalType } from '@/types';

export function WorkspaceAddons({ subscription, rentalType, pricesIncludeVat }: {
  subscription: BillingSubscription;
  rentalType: RentalType;
  pricesIncludeVat: boolean;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [selectedCode, setSelectedCode] = useState<string>();
  const [pendingCode, setPendingCode] = useState<string>();
  const [timedOut, setTimedOut] = useState(false);
  const catalog = useQuery({
    queryKey: ['billing', 'commercial-catalog', subscription.commercialCatalog],
    queryFn: () => CommercialSignupApi.getSubscriptionCatalog(subscription.commercialCatalog!),
    enabled: subscription.commercialCatalog != null,
  });
  const enabled = subscription.enabledAddons ?? [];
  const waiting = !!pendingCode && !enabled.includes(pendingCode);
  const tier = subscription.planTier;
  const agency = tier === 'Agency';
  const metered = agency && subscription.usesMeteredAgencyBilling === true;
  const quantity = metered ? null : agency ? subscription.roomQuantity ?? 0 : 1;
  const properties = subscription.billablePropertyCount;
  const mutation = useMutation({
    mutationFn: (addon: CommercialAddon) => BillingApi.buyOrgAddon(addon.code, {
      planTier: tier, unitPriceMonthly: addon.priceMonthly!, quantity, perUnitUsage: metered,
      ...(addon.pricePerPropertyMonthly != null && addon.pricePerPropertyMonthly > 0 ? { propertyUnitPriceMonthly: addon.pricePerPropertyMonthly, propertyQuantity: properties } : {}),
    }),
    onError: error => {
      if (getErrorCode(error) === 'commercial_quote_changed') {
        void catalog.refetch();
        void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
      }
    },
    onSuccess: (result, addon) => {
      setSelectedCode(undefined);
      if (result.status === 'payment_required') {
        redirectToStripe(result.paymentUrl);
        return;
      }
      setPendingCode(addon.code);
      setTimedOut(false);
      void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
    },
  });
  useEffect(() => {
    if (!pendingCode) return;
    if (!waiting) {
      if (pendingCode === 'fiscal' || pendingCode === 'sdi') {
        void client.invalidateQueries({ queryKey: delegationKey(false) });
      }
      void client.invalidateQueries({ queryKey: ME_QUERY_KEY }).then(() => {
        // A later removal of the module is a new subscription state, not a pending purchase.
        setPendingCode(code => code === pendingCode ? undefined : code);
      });
      return;
    }
    if (timedOut) return;
    const poll = window.setInterval(() => void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY }), CHECKOUT_CONFIRM_POLL_MS);
    const timeout = window.setTimeout(() => setTimedOut(true), CHECKOUT_CONFIRM_TIMEOUT_MS);
    return () => { window.clearInterval(poll); window.clearTimeout(timeout); };
  }, [client, pendingCode, waiting, timedOut]);

  const money = (value: number, addon: CommercialAddon) => new Intl.NumberFormat(i18n.language, {
    style: 'currency', currency: addon.currency,
  }).format(value);
  const price = (addon: CommercialAddon) => {
    const unit = addon.priceMonthly!;
    if (addon.pricePerPropertyMonthly != null && addon.pricePerPropertyMonthly > 0 && properties != null) {
      return t('commercial.propertyAddonMonthlyPrice', {
        base: money(unit, addon), unit: money(addon.pricePerPropertyMonthly, addon), count: properties,
        total: money(unit + addon.pricePerPropertyMonthly * properties, addon),
      });
    }
    if (agency && !metered && quantity != null)
      return t('commercial.licensedMonthlyPrice', { unit: money(unit, addon), count: quantity, total: money(unit * quantity, addon) });
    return money(unit, addon) + t(metered ? 'commercial.perRoomMonth' : 'commercial.monthSuffix');
  };
  const modules = applicableAddons(addonsForTier(catalog.data ?? [], tier, metered), rentalType);
  const canPurchase = (addon: CommercialAddon) =>
    !enabled.includes(addon.code) && !addon.includedInPlans?.includes(tier) && allowsExtras(tier, addon.code)
    && (addon.requires ?? []).every(required => enabled.includes(required))
    && (!(addon.pricePerPropertyMonthly && addon.pricePerPropertyMonthly > 0) || (properties ?? 0) > 0)
    && addon.purchasable && addon.priceMonthly != null && addon.priceMonthly > 0 && (metered || (quantity ?? 0) > 0)
    && (subscription.status === 'active' || subscription.status === 'trialing');
  const selected = modules.find(addon => addon.code === selectedCode && canPurchase(addon));

  return (
    <PlainSection title={t('commercial.moduleStatus')}>
      {catalog.isPending && <p role="status">{t('accountBilling.loading')}</p>}
      {catalog.isError && <Button variant="outline" onClick={() => void catalog.refetch()}>{t('shared.errorFallback.tryAgain')}</Button>}
      <ul className="divide-y text-sm">
        {modules.map(addon => {
          const active = enabled.includes(addon.code);
          const included = addon.includedInPlans?.includes(tier);
          const purchasable = canPurchase(addon);
          return (
            <li key={addon.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{t(`commercial.addons.${addon.code}.title`)}</p>
                <p className="text-muted-foreground">{active ? t(included ? 'commercial.includedInSubscription' : 'commercial.moduleActive')
                  : purchasable ? price(addon) : t('commercial.moduleInactive')}</p>
              </div>
              {purchasable && <Button size="sm" variant="outline" disabled={waiting || mutation.isPending}
                onClick={() => { mutation.reset(); setSelectedCode(addon.code); }}>{t('commercial.activateAddon')}</Button>}
            </li>
          );
        })}
      </ul>
      {waiting && <p role="status">{t(timedOut ? 'commercial.addonDelayed' : 'commercial.addonProcessing')}</p>}
      {waiting && timedOut && <Button variant="outline" onClick={() => { setTimedOut(false); void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY }); }}>
        {t('commercial.checkPayment')}
      </Button>}
      {selected && <ConfirmationDialog
        open onOpenChange={open => { if (!open && !mutation.isPending) setSelectedCode(undefined); }}
        title={t('commercial.confirmAddon', { name: t(`commercial.addons.${selected.code}.title`) })}
        description={t('commercial.addonCharge', { price: price(selected), tax: t(pricesIncludeVat ? 'commercial.compareNoteVatIncluded' : 'commercial.taxNote') })}
        confirmLabel={t('commercial.activateAddon')} isLoading={mutation.isPending} confirmDisabled={catalog.isFetching}
        onConfirm={async () => { await mutation.mutateAsync(selected); }}
      >
        {mutation.isError && <p role="alert">{getProblemMessage(mutation.error, t) ?? t('commercial.addonFailed')}</p>}
      </ConfirmationDialog>}
    </PlainSection>
  );
}
