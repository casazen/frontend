import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { commercialRouteAllowed } from '@/features/onboarding/commercial-access';
import { useWorkspace } from '@/hooks/use-workspace';
import { ACCOUNT_BILLING_PATH, billingPagePath, isBillingContext } from '@/lib/billing-routes';
import { hasAccountBillingPage, isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { Button } from '@/components/ui/button';
import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { ROUTE_MANIFEST, type RouteManifestEntry } from '@/config/route-manifest';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { canonicalSettingsPath } from '@/features/settings-center/legacy-settings-redirects';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

const AgencySettingsDetail = lazy(async () => ({ default: (await import('@/features/account/agency-settings-detail')).AgencySettingsDetail }));

const SupplierSettingsFrame = lazy(async () => ({ default: (await import('@/features/supplier/settings/supplier-settings-frame')).SupplierSettingsFrame }));

const StaffSettingsFrame = lazy(async () => ({ default: (await import('@/features/admin/staff-settings-frame')).StaffSettingsFrame }));

const LAZY_ROUTE_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = Object.fromEntries(
  ROUTE_MANIFEST.map((entry) => [entry.path, lazy(entry.component)]),
);

export function ManifestRoute({ entry }: { entry: RouteManifestEntry }) {
  const { pathname, search, state } = useLocation();
  const params = new URLSearchParams(search);
  const agencyDetail = params.get('from') === 'agency-settings' || (entry.path === '/app/account/settings' && ['category', 'section', 'option'].some(key => params.has(key)));
  const user = useCommercialProfile();
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  // Impostazioni is for the agency admin only: anyone else keeps the page at its own address, as before the move.
  const canonical = flags.unifiedNavigation && canManageSettings(hasPermission)
    ? canonicalSettingsPath(pathname, search, contexts.map((context) => context.contextKey))
    : null;
  if (canonical) return <Navigate to={canonical} state={state as unknown} replace />;
  if (!commercialRouteAllowed(user, pathname)) {
    const billingPath = !hasAccountBillingPage(contexts) && isBillingContext(entry.context)
      ? billingPagePath(entry.context)
      : ACCOUNT_BILLING_PATH;
    const active = user?.workspaceSubscriptionActive === true;
    return (
      <section className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-semibold">{t(active ? 'commercial.moduleRequired' : 'commercial.subscriptionRequired')}</h1>
        <p>{t(active ? 'commercial.moduleRequiredText' : 'commercial.subscriptionRequiredText')}</p>
        {isOrgBillingAdmin(contexts) && <Button asChild><Link to={billingPath}>{t('commercial.managePlan')}</Link></Button>}
      </section>
    );
  }
  const Component = LAZY_ROUTE_COMPONENTS[entry.path];
  return (
    <Suspense fallback={<LoadingScreen className="h-auto flex-1" />}>
      {agencyDetail ? <AgencySettingsDetail><Component /></AgencySettingsDetail>
        : entry.context === 'admin' && flags.staffConsole ? <StaffSettingsFrame><Component /></StaffSettingsFrame>
        : entry.context === 'supplier' && flags.supplierPortalLayout ? <SupplierSettingsFrame><Component /></SupplierSettingsFrame>
        : <Component />}
    </Suspense>
  );
}
