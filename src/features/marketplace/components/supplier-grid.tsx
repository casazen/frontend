import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QuoteRequestPanel } from '@/features/service-requests/interventions/request/quote-request-panel';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import type { SupplierPicker } from '@/types/service-request';
import { MARKETPLACE_SUPPLIER_DRAWER_KIND } from '../marketplace-supplier-drawer';
import { SupplierCard } from './supplier-card';

export function SupplierGrid({ suppliers, testId = 'marketplace-supplier-grid' }: { suppliers: readonly SupplierPicker[]; testId?: string }) {
  const drawer = useDetailDrawer();
  const quotes = useFeatureFlags().flags.marketplaceQuoteRequest;
  const [search] = useSearchParams();
  const [quoteFor, setQuoteFor] = useState<SupplierPicker | null>(null);

  return (
    <>
      <div className="grid gap-2.5 md:grid-cols-2 md:gap-4 xl:grid-cols-3" data-testid={testId}>
        {suppliers.map((supplier) => (
          <SupplierCard
            key={supplier.orgId}
            supplier={supplier}
            onOpen={(opened, opener) => drawer.open(MARKETPLACE_SUPPLIER_DRAWER_KIND, opened.orgId, { opener })}
            onRequestQuote={quotes ? setQuoteFor : undefined}
          />
        ))}
      </div>
      {quotes ? <QuoteRequestPanel supplier={quoteFor} propertyId={search.get('propertyId') ?? undefined} onClose={() => setQuoteFor(null)} /> : null}
    </>
  );
}
