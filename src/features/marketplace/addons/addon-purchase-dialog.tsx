import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { getErrorCode, redirectToStripe } from '@/features/billing/billing-utils';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { getProblemMessage } from '@/lib/api-errors';
import { ORG_ADDONS_QUERY_KEY, BILLING_SUBSCRIPTION_QUERY_KEY, useBuyOrgAddon } from '@/queries/use-billing';
import type { BillingSubscription, OrgAddon, OrgAddonQuote } from '@/types';
import { formatMoney, hasPrice, monthlyCostOf } from './addon-model';

interface AddonPurchaseDialogProps {
  addon: OrgAddon;
  name: string;
  subscription: BillingSubscription;
  pricesIncludeVat?: boolean;
  refreshing: boolean;
  onProcessing: (code: string) => void;
  onClose: () => void;
}

export function AddonPurchaseDialog({ addon, name, subscription, pricesIncludeVat, refreshing, onProcessing, onClose }: AddonPurchaseDialogProps) {
  const { t, i18n } = useTranslation();
  const buy = useBuyOrgAddon();
  const included = addon.includedInPlan;
  const client = useQueryClient();
  const propertyCount = subscription.billablePropertyCount;
  const cost = monthlyCostOf(addon, propertyCount ?? 0);
  const perProperty = (cost.perProperty ?? 0) > 0;
  const knownQuantity = !perProperty || (propertyCount != null && Number.isInteger(propertyCount) && propertyCount > 0);
  const quote: OrgAddonQuote = {
    planTier: subscription.planTier, unitPriceMonthly: cost.base, quantity: 1, perUnitUsage: false,
    ...(perProperty && cost.perProperty !== null && { propertyUnitPriceMonthly: cost.perProperty, propertyQuantity: cost.properties }),
  };
  const money = (amount: number) => formatMoney(amount, addon.currency, i18n.language);

  const confirm = async () => {
    const result = await buy.mutateAsync({ code: addon.code, quote }, {
      onError: (error) => {
        if (getErrorCode(error) === 'commercial_quote_changed') {
          void client.invalidateQueries({ queryKey: ORG_ADDONS_QUERY_KEY });
          void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
        }
      },
    });
    if (result.status === 'payment_required') {
      redirectToStripe(result.paymentUrl);
    } else {
      onProcessing(addon.code);
    }
  };

  return (
    <ConfirmationDialog
      open
      onOpenChange={(open) => {
        if (!open && !buy.isPending) onClose();
      }}
      title={t(included ? 'marketplace.addons.dialog.titleIncluded' : 'marketplace.addons.dialog.title', { name })}
      description={t('marketplace.addons.dialog.scopeNote')}
      confirmLabel={t(included ? 'marketplace.addons.dialog.confirmIncluded' : 'marketplace.addons.dialog.confirm')}
      cancelLabel={t('marketplace.addons.dialog.cancel')}
      variant="default"
      cancelVariant="outline"
      isLoading={buy.isPending}
      confirmDisabled={refreshing || !knownQuantity || (!included && !hasPrice(addon))}
      onConfirm={confirm}
    >
      <div className="grid gap-3 text-sm" data-testid="addon-dialog-body">
        {included ? (
          <p>{t('marketplace.addons.dialog.included')}</p>
        ) : (
          <section aria-label={t('marketplace.addons.dialog.costTitle')} className="grid gap-2 rounded-lg border border-border p-3">
            <h3 className="font-semibold">{t('marketplace.addons.dialog.costTitle')}</h3>
            <dl className="grid gap-1">
              {addon.priceMonthly !== null ? (
                <div className="flex justify-between gap-4">
                  <dt>{t('marketplace.addons.dialog.base')}</dt>
                  <dd>{money(cost.base)}</dd>
                </div>
              ) : null}
              {cost.perProperty !== null ? (
                <div className="flex justify-between gap-4">
                  <dt>{t('marketplace.addons.dialog.perProperty', { amount: money(cost.perProperty), count: cost.properties })}</dt>
                  <dd>{money(cost.perProperty * cost.properties)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-border pt-1 font-semibold" data-testid="addon-dialog-total">
                <dt>{t('marketplace.addons.dialog.total')}</dt>
                <dd>{money(cost.total)}</dd>
              </div>
            </dl>
            <p className="text-foreground/80">{t('commercial.addonCharge', { price: money(cost.total) + t('commercial.monthSuffix'), tax: pricesIncludeVat == null ? '' : t(pricesIncludeVat ? 'commercial.compareNoteVatIncluded' : 'commercial.taxNote') })}</p>
            {cost.perProperty !== null ? <p className="text-foreground/80">{t('marketplace.addons.dialog.perPropertyNote')}</p> : null}
          </section>
        )}
        {buy.isPending ? (
          <p className="flex items-center gap-2 font-medium" role="status">
            <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            {t('marketplace.addons.dialog.working')}
          </p>
        ) : null}
        {buy.isError ? (
          <Alert variant="danger" data-testid="addon-dialog-error">
            {getProblemMessage(buy.error, t) ?? t('marketplace.addons.dialog.failed')}
          </Alert>
        ) : null}
      </div>
    </ConfirmationDialog>
  );
}
