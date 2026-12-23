import { useTranslation } from 'react-i18next';
import { SettingsCard } from '@/components/shared/settings-card';
import type { CalmAction } from '@/components/shared/calm';
import { CalmActionButton } from '@/components/shared/calm/calm-action';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { PlanFigures } from './plan-figures';
import { needsPaymentAction } from '@/features/billing/billing-utils';
import { usePlanTierLabel } from '@/hooks/use-plan-tier-label';
import { cn } from '@/lib/utils';
import type { BillingSubscription, BillingSubscriptionStatus, PlanTier } from '@/types';
import {
  pickPlanNotice,
  pickPlanPrimary,
  type PlanNotice,
  type PlanPrimary,
  type PlanUsage,
  type PortalHandle,
} from './account-billing-model';

const PAYMENT_NOTICE: Partial<Record<BillingSubscriptionStatus, string>> = {
  past_due: 'billing.notice.pastDue',
  incomplete: 'billing.notice.incomplete',
  unpaid: 'billing.notice.unpaid',
};

const PLAN_NOTICE: Record<PlanNotice, string> = {
  openAccess: 'accountBilling.plan.notice.openAccess',
  openAccessPricesPending: 'accountBilling.plan.notice.openAccessPricesPending',
  pricesPending: 'accountBilling.plan.notice.pricesPending',
};

const PRIMARY_LABEL: Record<Exclude<PlanPrimary, 'fixPayment'>, string> = {
  change: 'accountBilling.plan.change',
  choose: 'accountBilling.plan.choose',
  view: 'accountBilling.plan.view',
};

interface PlanFocusProps {
  subscription: BillingSubscription;
  tier: PlanTier;
  usage: PlanUsage;
  openAccess: boolean;
  pricesPending: boolean;
  plansLabel?: string;
  onOpenPlans: () => void;
  portal: PortalHandle;
}

/** The plan with what is used of it, the next charge and the one thing to do: the payment while it is not settled, the plans otherwise. */
export function PlanFocus({ subscription, tier, usage, openAccess, pricesPending, plansLabel, onOpenPlans, portal }: PlanFocusProps) {
  const { t } = useTranslation();
  const planLabel = usePlanTierLabel();
  const { status } = subscription;

  const paymentKey = PAYMENT_NOTICE[status];
  const planNotice = pickPlanNotice(openAccess, pricesPending);
  const notice = paymentKey
    ? t(paymentKey)
    : planNotice
      ? t(PLAN_NOTICE[planNotice])
      : status === 'canceled'
        ? t('billing.notice.canceled')
        : null;

  const primaryKind = pickPlanPrimary(status, pricesPending);
  const primary: CalmAction =
    primaryKind === 'fixPayment'
      ? { label: t('billing.portal.completePayment'), onClick: portal.open, loading: portal.pending, testId: 'account-billing-primary' }
      : { label: plansLabel ?? t(PRIMARY_LABEL[primaryKind]), onClick: onOpenPlans, testId: 'account-billing-primary' };

  return (
    <SettingsCard
      testId="account-billing-plan"
      title={`${t('accountBilling.plan.title', { plan: planLabel(tier) })} · ${t('accountBilling.plan.kicker')}`}
      action={status !== 'none' ? <StatusBadge kind="subscription" status={status} /> : undefined}
    >
      {notice ? (
        <p data-testid="account-billing-notice" className={cn('text-sm', needsPaymentAction(status) && 'rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-warning-foreground')}>
          {notice}
        </p>
      ) : null}
      <PlanFigures subscription={subscription} usage={usage} />
      <CalmActionButton action={primary} />
    </SettingsCard>
  );
}
