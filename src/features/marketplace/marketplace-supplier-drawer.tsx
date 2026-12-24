import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  registerDetail,
  type DetailContentProps,
  type DetailTitleProps,
} from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { QuoteRequestPanel } from '@/features/service-requests/interventions/request/quote-request-panel';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMarketplaceSuppliers } from '@/queries/use-service-requests';
import type { SupplierPicker } from '@/types/service-request';
import {
  SupplierAbout,
  SupplierContacts,
  SupplierCoverage,
  SupplierPhotos,
  SupplierServices,
  SupplierTrust,
} from './components/supplier-sections';
import { marketplaceSupplierPath } from './lib/marketplace-paths';

export const MARKETPLACE_SUPPLIER_DRAWER_KIND = 'marketplace-supplier';

function useSupplierOfTheList(id: string) {
  const suppliers = useMarketplaceSuppliers({ accountScope: true, includeTrusted: true });

  return { ...suppliers, supplier: suppliers.data?.items.find((candidate) => candidate.orgId === id) };
}

export function SupplierDrawerTitle({ id }: DetailTitleProps) {
  const { supplier } = useSupplierOfTheList(id);
  return <>{supplier?.legalName ?? ''}</>;
}

function SupplierDetails({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();
  const quotes = useFeatureFlags().flags.marketplaceQuoteRequest;
  const [search] = useSearchParams();
  const [quoting, setQuoting] = useState(false);
  return (
    <div className="space-y-6 pb-2" data-testid="marketplace-supplier-detail">
      <SupplierPhotos supplier={supplier} />
      <SupplierTrust supplier={supplier} />

      <div className="flex flex-wrap gap-2">
        {quotes ? (
          <Button type="button" onClick={() => setQuoting(true)} data-testid="marketplace-drawer-request-quote">{t('marketplace.card.requestQuote')}</Button>
        ) : null}
        <Button asChild variant="outline" data-testid="marketplace-open-page">
          <Link to={marketplaceSupplierPath(supplier.orgId)}>{t('marketplace.drawer.openPage')}</Link>
        </Button>
        {supplier.showcaseSlug ? (
          <Button asChild variant="outline" data-testid="marketplace-showcase-link">
            <Link to={`/fornitori/${encodeURIComponent(supplier.showcaseSlug)}`}>{t('marketplace.drawer.showcase')}</Link>
          </Button>
        ) : null}
      </div>

      <SupplierAbout supplier={supplier} />
      <SupplierServices supplier={supplier} />
      <SupplierCoverage supplier={supplier} />
      <SupplierContacts supplier={supplier} />
      {quotes ? <QuoteRequestPanel supplier={quoting ? supplier : null} propertyId={search.get('propertyId') ?? undefined} onClose={() => setQuoting(false)} /> : null}
    </div>
  );
}

export function SupplierDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const { supplier, isLoading, isError, error, refetch } = useSupplierOfTheList(id);

  if (isLoading) return <SkeletonLine lines={4} />;

  if (isError && !supplier) {
    return <ErrorState title={t('marketplace.drawer.loadError')} error={error} onRetry={() => void refetch()} />;
  }

  if (!supplier) {
    return (
      <div role="status" className="space-y-1 py-4" data-testid="marketplace-supplier-not-found">
        <p className="font-semibold">{t('marketplace.drawer.notFound')}</p>
      </div>
    );
  }

  return <SupplierDetails supplier={supplier} />;
}

registerDetail(MARKETPLACE_SUPPLIER_DRAWER_KIND, {
  title: SupplierDrawerTitle,
  Content: SupplierDrawerContent,
});
