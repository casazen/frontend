import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { commercialRouteAllowed } from '@/features/onboarding/commercial-access';
import { Button } from '@/components/ui/button';
import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { ROUTE_MANIFEST, type RouteManifestEntry } from '@/config/route-manifest';
import { LoadingScreen } from '@/components/shared/loading-screen';

const AgencySettingsDetail = lazy(async () => ({ default: (await import('@/features/account/agency-settings-detail')).AgencySettingsDetail }));

const LAZY_ROUTE_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = Object.fromEntries(
  ROUTE_MANIFEST.map((entry) => [entry.path, lazy(entry.component)]),
);

export function ManifestRoute({ entry }: { entry: RouteManifestEntry }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const agencyDetail = params.get('from') === 'agency-settings' || (entry.path === '/app/account/settings' && ['category', 'section', 'option'].some(key => params.has(key)));
  const user = useCommercialProfile();
  const { t } = useTranslation();
  if (!commercialRouteAllowed(user, entry.path)) return <section className="mx-auto max-w-xl space-y-4 p-8"><h1 className="text-2xl font-semibold">{t('commercial.moduleRequired')}</h1><p>{t('commercial.moduleRequiredText')}</p><Button asChild><Link to="/app/account/billing">{t('commercial.managePlan')}</Link></Button></section>;
  const Component = LAZY_ROUTE_COMPONENTS[entry.path];
  return (
    <Suspense fallback={<LoadingScreen className="h-auto flex-1" />}>
      {agencyDetail ? <AgencySettingsDetail><Component /></AgencySettingsDetail> : <Component />}
    </Suspense>
  );
}
