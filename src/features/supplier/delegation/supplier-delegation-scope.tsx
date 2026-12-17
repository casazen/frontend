import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, UserCog } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getSupplierDelegation, setSupplierDelegation, subscribeSupplierDelegation, type SupplierDelegation } from '@/lib/supplier-delegation';
import { useTrustedSuppliers } from '@/queries/trustedSuppliers';
import { supplierPortalPaths } from '../services/lib/service-paths';
import { SupplierPortalContext, type SupplierPortal } from './supplier-portal-context';
import { TRUSTED_SUPPLIERS_PATH, delegatedPortalBase } from './delegated-portal-paths';

const TABS = [
  { key: 'services', path: 'services' },
  { key: 'availability', path: 'availability' },
  { key: 'requests', path: 'requests' },
] as const;

let mountedScopes = 0;

function isSameDelegation(a: SupplierDelegation | null, b: SupplierDelegation | null): boolean {
  return a !== null && b !== null && a.supplierOrgId === b.supplierOrgId && a.trustedSupplierId === b.trustedSupplierId;
}

export function SupplierDelegationScope({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { trustedSupplierId = '' } = useParams();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useTrustedSuppliers();
  const trusted = data?.find((supplier) => supplier.id === trustedSupplierId && supplier.delegatedAccessEnabled === true);
  const supplierOrgId = trusted?.supplierOrgId;
  const supplierName = trusted ? trusted.supplierName || t('supplier.trusted.supplierLabel', { id: trusted.supplierOrgId }) : '';

  const portal = useMemo<SupplierPortal | null>(() => {
    if (!supplierOrgId) return null;
    const base = delegatedPortalBase(trustedSupplierId);
    const requests = `${base}/requests`;
    return {
      paths: supplierPortalPaths(base, requests, () => requests),
      delegation: { trustedSupplierId, supplierOrgId, supplierName },
    };
  }, [trustedSupplierId, supplierOrgId, supplierName]);

  // The supplier's data is cached under the same keys as a supplier's own portal: it is dropped on the way in and out, so that one
  // supplier's answers are never shown for another, or for the agency's own pages. Every tab is a route with its own scope, and a tab
  // change mounts the next page (whose queries start at once) in the same commit that unmounts this one: the way out is only taken
  // once no scope is left, and the way in only for another supplier, or the next page's queries would be destroyed mid-flight.
  useEffect(() => {
    if (!portal) return;
    mountedScopes += 1;
    if (!isSameDelegation(getSupplierDelegation(), portal.delegation)) {
      queryClient.removeQueries({ queryKey: ['supplier'] });
      setSupplierDelegation(portal.delegation);
    }
    return () => {
      mountedScopes -= 1;
      queueMicrotask(() => {
        if (mountedScopes > 0) return;
        setSupplierDelegation(null);
        queryClient.removeQueries({ queryKey: ['supplier'] });
      });
    };
  }, [portal, queryClient]);

  const active = useSyncExternalStore(subscribeSupplierDelegation, getSupplierDelegation);
  const ready = portal !== null && isSameDelegation(active, portal.delegation);

  if (isLoading) return <LoadingScreen message={t('supplier.delegation.loading')} className="h-auto py-12" />;

  if (isError) {
    return <ErrorState testId="supplier-delegation-error" title={t('supplier.delegation.loadError')} error={error} onRetry={() => void refetch()} />;
  }

  if (!portal) {
    return (
      <div data-testid="supplier-delegation-unavailable">
        <EmptyState
          icon={UserCog}
          title={t('supplier.delegation.unavailableTitle')}
          description={t('supplier.delegation.unavailableDescription')}
          action={{ label: t('supplier.delegation.back'), href: TRUSTED_SUPPLIERS_PATH }}
        />
      </div>
    );
  }

  if (!ready) return <LoadingScreen message={t('supplier.delegation.loading')} className="h-auto py-12" />;

  const base = delegatedPortalBase(trustedSupplierId);
  return (
    <SupplierPortalContext.Provider value={portal}>
      <div className="min-w-0 space-y-6" data-testid="supplier-delegation-scope">
        <Alert
          variant="info"
          icon={UserCog}
          title={t('supplier.delegation.banner', { name: supplierName })}
          action={
            <Button asChild variant="outline" size="sm">
              <Link to={TRUSTED_SUPPLIERS_PATH} data-testid="supplier-delegation-exit">
                <ArrowLeft aria-hidden="true" className="size-4" />
                {t('supplier.delegation.exit')}
              </Link>
            </Button>
          }
          data-testid="supplier-delegation-banner"
        >
          {t('supplier.delegation.bannerHint')}
        </Alert>
        <nav aria-label={t('supplier.delegation.navLabel', { name: supplierName })} className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={`${base}/${tab.path}`}
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
                )
              }
            >
              {t(`supplier.delegation.tabs.${tab.key}`)}
            </NavLink>
          ))}
        </nav>
        {children}
      </div>
    </SupplierPortalContext.Provider>
  );
}
