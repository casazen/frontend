import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { formatBillingDate } from '@/features/billing/billing-utils';
import type { BillingSubscription } from '@/types';
import { nextChargeAt, type Meter, type PlanUsage } from './account-billing-model';

function usageText(meter: Meter, t: TFunction): string {
  return meter.max === null ? t('accountBilling.plan.unlimited', { used: meter.used }) : t('accountBilling.plan.usage', { used: meter.used, max: meter.max });
}

function Figure({ label, value, note, testId }: { label: string; value: string; note?: ReactNode; testId: string }) {
  return (
    <div className="min-w-0">
      <dt className="break-words text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 space-y-1">
        <span data-testid={testId} className="block break-words text-sm font-semibold">{value}</span>
        {note ? <span className="block text-xs text-muted-foreground">{note}</span> : null}
      </dd>
    </div>
  );
}

/** What the plan is used for, when the next charge is and, when it is known, what it costs a month. */
export function PlanFigures({ subscription, usage, fee }: { subscription: BillingSubscription; usage: PlanUsage; fee?: string }) {
  const { t, i18n } = useTranslation();
  const charge = nextChargeAt(subscription);
  const chargeText = (charge && formatBillingDate(charge, i18n.language))
    || (!charge && (subscription.status === 'none' || subscription.status === 'canceled') ? t('accountBilling.plan.noCharge') : '—');
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
      {usage.properties ? <Figure testId="account-billing-properties" label={t('accountBilling.plan.properties')} value={usageText(usage.properties, t)} /> : null}
      {usage.seats ? (
        <Figure testId="account-billing-people" label={t('accountBilling.plan.peopleSeats')} value={usageText(usage.seats, t)} note={t('accountBilling.plan.peopleHelp')} />
      ) : null}
      <Figure testId="account-billing-next-charge" label={t('accountBilling.plan.nextCharge')} value={chargeText} />
      {fee ? <Figure testId="account-billing-fee" label={t('accountBilling.plan.fee')} value={fee} /> : null}
    </dl>
  );
}
