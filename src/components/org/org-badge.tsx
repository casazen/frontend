import { useTranslation } from 'react-i18next';
import { getArea } from '@/config/areas';
import type { AppContextKey } from '@/config/route-manifest';
import { Link, useMatch } from 'react-router-dom';
import { useCurrentUser } from '@/queries/use-users';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Badge } from '@/components/ui/badge';
import { useSupplierProfile } from '@/queries/supplier/use-profile';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { usePlanPagePath } from '@/hooks/use-billing-context';
import { PlanBadge } from './plan-badge';

const BADGE_CLASS = 'flex items-center gap-2 rounded-md px-2 py-1';

export function OrgBadge({ area }: { area?: AppContextKey }) {
  const { t } = useTranslation();
  const { org, isLoading } = useCurrentUser();
  const planPath = usePlanPagePath();
  const supplier = useMatch('/app/supplier/*');
  const longRent = useMatch('/app/long-rent/*') !== null || area === 'long-rent';
  const { flags } = useFeatureFlags();

  const areaLabel = area ? (
    <span data-testid="header-area" className="block truncate text-sm font-semibold leading-tight text-foreground">
      {t(getArea(area).nameKey)}
    </span>
  ) : null;
  const badgeClass = area ? 'flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-md px-1' : BADGE_CLASS;

  // The same login can also own a rental workspace. Its name, plan and billing page belong to that workspace.
  if (supplier || area === 'supplier') {
    if (areaLabel) return <div className={badgeClass} data-testid="org-badge">{areaLabel}</div>;
    if (flags.supplierPortalLayout) return <SupplierBadge />;
    return (
      <Link to="/app/supplier/settings?tab=fatturazione" data-testid="org-badge"
        className={`${badgeClass} min-h-11 text-sm font-medium hover:bg-muted/60`}>
        {t('eInvoice.tab')}
      </Link>
    );
  }

  if (isLoading || !org) return areaLabel ? <div className={badgeClass}>{areaLabel}</div> : null;

  const content = area ? (
    <>
      {areaLabel}
      <span className="block truncate text-xs text-muted-foreground" title={org.name}>{org.name}</span>
    </>
  ) : (
    <>
      <span className="hidden max-w-[12rem] truncate text-sm font-medium text-foreground sm:inline">
        {org.name}
      </span>
      {longRent ? (
        <Badge variant="outline" data-testid="org-internal-use" className="font-normal">{t('areas.longRent.internalShort')}</Badge>
      ) : (
        <PlanBadge planTier={org.planTier} />
      )}
    </>
  );

  if (!planPath) {
    return (
      <div className={badgeClass} data-testid="org-badge">
        {content}
      </div>
    );
  }

  return (
    <Link
      to={planPath}
      className={`${badgeClass} transition-colors hover:bg-muted/60`}
      data-testid="org-badge"
      title={t('plan.managePlan')}
    >
      {content}
      {area ? <span className="sr-only">{t('plan.managePlan')}</span> : null}
    </Link>
  );
}

/**
 * The supplier's business and its plan, as the header of the agency shows the organization (board 60). The plan is the one the server
 * answers, never one guessed here; the link to the billing data moved to the menu of the user.
 */
function SupplierBadge() {
  const { t } = useTranslation();
  const profile = useSupplierProfile();
  const plan = useSupplierPlan();
  const name = profile.data?.legalName?.trim();
  if (!name) return null;
  return (
    <Link to="/app/supplier/settings?tab=piano" data-testid="org-badge" title={t('plan.managePlan')}
      className={`${BADGE_CLASS} min-h-11 transition-colors hover:bg-muted/60`}>
      <span className="hidden max-w-[12rem] truncate text-sm font-medium text-foreground sm:inline">{name}</span>
      {plan.data?.plan ? <Badge variant="secondary" data-testid="plan-badge">{plan.data.plan}</Badge> : null}
      <span className="sr-only">{t('plan.managePlan')}</span>
    </Link>
  );
}
