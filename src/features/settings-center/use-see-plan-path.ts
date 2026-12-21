import { useLocation } from 'react-router-dom';
import { useWorkspace } from '@/hooks/use-workspace';
import { ACCOUNT_BILLING_PATH, planPagePath, resolveBillingContext } from '@/lib/billing-routes';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';

/** «Vedi il piano»: Amministrazione › Abbonamento CasaZen, or the plan page of the rental area for who has no Amministrazione. */
export function useSeePlanPath(): string {
  const { pathname } = useLocation();
  const { contexts } = useWorkspace();
  if (hasAccountBillingPage(contexts)) return ACCOUNT_BILLING_PATH;
  const context = resolveBillingContext(pathname, contexts.map((item) => item.contextKey));
  return planPagePath(context ?? 'short-rent');
}
