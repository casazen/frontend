import { useSearchParams } from 'react-router-dom';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { LeasesPage } from './leases-page';
import { LegacyLeasesRedirect } from './legacy-leases-redirect';

/**
 * Contratti (board 131): with the unified navigation the address lists every lease; a link to the leases of one property
 * (`?propertyId=`) still opens the tab of that property, as it did before.
 */
export function LongRentLeasesRoute() {
  const [params] = useSearchParams();
  const unified = useFeatureFlags().flags.unifiedNavigation;
  if (!unified || params.has('propertyId')) return <LegacyLeasesRedirect />;
  return <LeasesPage />;
}
