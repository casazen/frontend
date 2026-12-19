import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getPlanTierLabel } from '@/lib/i18n-labels';
import { useBillingPlans } from '@/queries/use-billing';

/** With price list 3.8 the name of a plan is the one the API gives (Host Base, Agency Base); the client labels stay as the fallback while the list is not there. */
export function usePlanTierLabel(): (tier: string) => string {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const plans = useBillingPlans(flags.planCatalogV38);
  const list = flags.planCatalogV38 ? plans.data : undefined;
  return useCallback(
    (tier: string) => list?.find((plan) => plan.tier === tier)?.displayName?.trim() || getPlanTierLabel(tier, t),
    [list, t],
  );
}
