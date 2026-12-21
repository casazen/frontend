import { useEffect, useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { useTranslation } from 'react-i18next';
import { BillingApi } from '@/api/billing.api';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CHECKOUT_CONFIRM_POLL_MS, CHECKOUT_CONFIRM_TIMEOUT_MS, getErrorCode, redirectToStripe } from '@/features/billing/billing-utils';
import { MAX_VAT_COUNT } from '@/features/marketplace/addons/addon-model';
import { addonsForTier, allowsExtras, applicableAddons, type CommercialAddon } from '@/features/onboarding/commercial-model';
import { getProblemMessage } from '@/lib/api-errors';
import { ME_QUERY_KEY } from '@/lib/onboarding-gate';
import { ADDON_USAGE_QUERY_KEY, BILLING_SUBSCRIPTION_QUERY_KEY, ORG_ADDONS_QUERY_KEY } from '@/queries/use-billing';
import type { BillingSubscription, RentalType } from '@/types';

const BASE31_CATALOG = 4;

export function WorkspaceAddons({ subscription, rentalType, pricesIncludeVat }: {
  subscription: BillingSubscription;
  rentalType: RentalType;
  pricesIncludeVat: boolean;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [selectedCode, setSelectedCode] = useState<string>();
  const [pending, setPending] = useState<{ code: string; vatCount?: number }>();
  const [vatDraft, setVatDraft] = useState('');
  const vatInputId = useId();
  const [timedOut, setTimedOut] = useState(false);
  const catalog = useQuery({
    queryKey: ['billing', 'commercial-catalog', subscription.commercialCatalog],
    queryFn: () => CommercialSignupApi.getSubscriptionCatalog(subscription.commercialCatalog!),
    enabled: subscription.commercialCatalog != null,
  });
  const enabled = subscription.enabledAddons ?? [];
  const base31 = subscription.commercialCatalog === BASE31_CATALOG;
  const currentVats = subscription.vatCount ?? 0;
  const requestedVats = Number(vatDraft);
  const editingVats = base31 && selectedCode === 'sdi';
  const invalidVats = editingVats && (!/^\d+$/.test(vatDraft) || requestedVats <= currentVats || requestedVats > MAX_VAT_COUNT);
  const waiting = !!pending && (!enabled.includes(pending.code) || currentVats < (pending.vatCount ?? 0));
  const tier = subscription.planTier;
  const legacyAgency = !base31 && tier === 'Agency';
  const metered = legacyAgency && subscription.usesMeteredAgencyBilling === true;
  const quantity = metered ? null : legacyAgency ? subscription.roomQuantity ?? 0 : 1;
  const properties = subscription.billablePropertyCount;
  const mutation = useMutation({
    mutationFn: ({ addon, vatCount }: { addon: CommercialAddon; vatCount?: number }) => BillingApi.buyOrgAddon(addon.code, {
      planTier: tier, unitPriceMonthly: addon.priceMonthly!, quantity: vatCount ?? quantity, perUnitUsage: metered,
      ...(!base31 && addon.pricePerPropertyMonthly != null && addon.pricePerPropertyMonthly > 0 ? { propertyUnitPriceMonthly: addon.pricePerPropertyMonthly, propertyQuantity: properties } : {}),
    }),
    onError: error => {
      if (getErrorCode(error) === 'commercial_quote_changed') {
        void catalog.refetch();
        void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
      }
    },
    onSuccess: (result, { addon, vatCount }) => {
      setSelectedCode(undefined);
      if (result.status === 'payment_required') {
        redirectToStripe(result.paymentUrl);
        return;
      }
      setPending({ code: addon.code, vatCount });
      setTimedOut(false);
      void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
    },
  });
  useEffect(() => {
    if (!pending) return;
    if (!waiting) {
      if (pending.code === 'fiscal' || pending.code === 'sdi') {
        void client.invalidateQueries({ queryKey: delegationKey(false) });
      }
      void client.invalidateQueries({ queryKey: ADDON_USAGE_QUERY_KEY });
      void client.invalidateQueries({ queryKey: ORG_ADDONS_QUERY_KEY });
      void client.invalidateQueries({ queryKey: ME_QUERY_KEY }).then(() => {
        // A later removal of the module is a new subscription state, not a pending purchase.
        setPending(current => current === pending ? undefined : current);
      });
      return;
    }
    if (timedOut) return;
    const poll = window.setInterval(() => void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY }), CHECKOUT_CONFIRM_POLL_MS);
    const timeout = window.setTimeout(() => setTimedOut(true), CHECKOUT_CONFIRM_TIMEOUT_MS);
    return () => { window.clearInterval(poll); window.clearTimeout(timeout); };
  }, [client, pending, waiting, timedOut]);

  const money = (value: number, addon: CommercialAddon) => new Intl.NumberFormat(i18n.language, {
    style: 'currency', currency: addon.currency,
  }).format(value);
  const price = (addon: CommercialAddon, vatCount?: number) => {
    const unit = addon.priceMonthly!;
    if (base31) {
      if (vatCount != null) return t('commercial.sdiMonthlyPrice', {
        unit: money(unit, addon), count: vatCount, total: money(unit * vatCount, addon),
      });
      return t(addon.code === 'sdi' ? 'commercial.pricePerVat' : 'commercial.pricePerOrg', { price: money(unit, addon) });
    }
    if (addon.pricePerPropertyMonthly != null && addon.pricePerPropertyMonthly > 0 && properties != null) {
      return t('commercial.propertyAddonMonthlyPrice', {
        base: money(unit, addon), unit: money(addon.pricePerPropertyMonthly, addon), count: properties,
        total: money(unit + addon.pricePerPropertyMonthly * properties, addon),
      });
    }
    if (legacyAgency && !metered && quantity != null)
      return t('commercial.licensedMonthlyPrice', { unit: money(unit, addon), count: quantity, total: money(unit * quantity, addon) });
    return money(unit, addon) + t(metered ? 'commercial.perRoomMonth' : 'commercial.monthSuffix');
  };
  const offers = catalog.data ?? [];
  const modules = applicableAddons(base31 ? offers : addonsForTier(offers, tier, metered), rentalType);
  const canPurchase = (addon: CommercialAddon) => {
    if (subscription.status !== 'active' && subscription.status !== 'trialing') return false;
    if (addon.includedInPlans?.includes(tier) || !addon.purchasable || addon.priceMonthly == null || addon.priceMonthly <= 0) return false;
    if (base31) {
      if (addon.code === 'sdi') return currentVats < MAX_VAT_COUNT && (!enabled.includes('sdi') || currentVats > 0);
      return addon.code === 'ai' && !enabled.includes('ai');
    }
    return !enabled.includes(addon.code) && allowsExtras(tier, addon.code)
      && (addon.requires ?? []).every(required => enabled.includes(required))
      && (!(addon.pricePerPropertyMonthly && addon.pricePerPropertyMonthly > 0) || (properties ?? 0) > 0)
      && (metered || (quantity ?? 0) > 0);
  };
  const selected = modules.find(addon => addon.code === selectedCode && canPurchase(addon));
  const increasing = editingVats && currentVats > 0;

  return (
    <PlainSection title={t('commercial.moduleStatus')}>
      {catalog.isPending && <p role="status">{t('accountBilling.loading')}</p>}
      {catalog.isError && <Button variant="outline" onClick={() => void catalog.refetch()}>{t('shared.errorFallback.tryAgain')}</Button>}
      <ul className="divide-y text-sm">
        {modules.map(addon => {
          const active = enabled.includes(addon.code);
          const included = addon.includedInPlans?.includes(tier);
          const purchasable = canPurchase(addon);
          const sdi = base31 && addon.code === 'sdi';
          return (
            <li key={addon.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{t(`commercial.addons.${addon.code}.title`)}</p>
                <p className="text-muted-foreground">{active ? t(included ? 'commercial.includedInSubscription' : 'commercial.moduleActive')
                  : purchasable ? price(addon) : t('commercial.moduleInactive')}</p>
                {sdi && currentVats > 0 && <p>{t('commercial.coveredVats', { count: currentVats })}</p>}
              </div>
              {purchasable && <Button size="sm" variant="outline" disabled={waiting || mutation.isPending}
                onClick={() => {
                  mutation.reset();
                  if (sdi) setVatDraft(String(currentVats + 1));
                  setSelectedCode(addon.code);
                }}>{t(sdi && currentVats > 0 ? 'commercial.increaseVatCount' : 'commercial.activateAddon')}</Button>}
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
        title={increasing ? t('commercial.increaseVatCount') : t('commercial.confirmAddon', { name: t(`commercial.addons.${selected.code}.title`) })}
        description={invalidVats ? price(selected) : t('commercial.addonCharge', {
          price: price(selected, editingVats ? requestedVats : undefined), tax: t(pricesIncludeVat ? 'commercial.compareNoteVatIncluded' : 'commercial.taxNote'),
        })}
        confirmLabel={t(increasing ? 'commercial.increaseVatCount' : 'commercial.activateAddon')}
        isLoading={mutation.isPending} confirmDisabled={catalog.isFetching || invalidVats}
        onConfirm={async () => { await mutation.mutateAsync({ addon: selected, vatCount: editingVats ? requestedVats : undefined }); }}
      >
        {editingVats && <div className="space-y-2">
          <Label htmlFor={vatInputId}>{t('commercial.totalVats')}</Label>
          <Input id={vatInputId} type="number" inputMode="numeric" min={currentVats + 1} max={MAX_VAT_COUNT} step={1} required
            value={vatDraft} onChange={event => setVatDraft(event.target.value)} disabled={mutation.isPending}
            aria-invalid={invalidVats} aria-describedby={vatInputId + '-hint'} />
          <p id={vatInputId + '-hint'} className="text-sm text-muted-foreground" role={invalidVats ? 'alert' : undefined}>
            {t('commercial.vatRange', { min: currentVats + 1, max: MAX_VAT_COUNT })}
          </p>
        </div>}
        {mutation.isError && <p role="alert">{getProblemMessage(mutation.error, t) ?? t('commercial.addonFailed')}</p>}
      </ConfirmationDialog>}
    </PlainSection>
  );
}
