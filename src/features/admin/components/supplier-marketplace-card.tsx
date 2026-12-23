import { useState } from 'react';
import { Search, Store } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { StaffCard } from '@/components/shared/staff-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ENDPOINT = '/admin/suppliers/marketplace';

interface MarketplaceSupplier {
  orgId: string;
  legalName: string;
  enabled: boolean;
}

export function SupplierMarketplaceCard() {
  const { t } = useTranslation();
  const [term, setTerm] = useState('');
  const suppliers = useQuery({
    queryKey: ['guest-supplier-marketplace', term],
    queryFn: ({ signal }) => ApiClient.get<MarketplaceSupplier[]>(ENDPOINT, { search: term }, { signal }),
    enabled: term.length >= 2,
    retry: false,
  });
  const publish = useMutation({
    mutationFn: ({ orgId, enabled }: { orgId: string; enabled: boolean }) => ApiClient.put<void>(`${ENDPOINT}/${orgId}`, { enabled }),
    onSuccess: () => { void suppliers.refetch(); },
  });

  return (
    <StaffCard icon={Store} title={t('admin.suppliers.marketplace.title')} testId="supplier-marketplace">
      <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        setTerm(String(new FormData(event.currentTarget).get('search')).trim());
      }}>
        <Label htmlFor="supplier-marketplace-search" className="block">{t('admin.suppliers.marketplace.search')}</Label>
        <div className="flex gap-2">
          <Input id="supplier-marketplace-search" name="search" type="search" required minLength={2} maxLength={100} className="min-w-0 flex-1" />
          <Button type="submit" variant="outline" className="gap-2"><Search className="size-4" aria-hidden="true" />{t('admin.suppliers.marketplace.submit')}</Button>
        </div>
      </form>
      {suppliers.isFetching && <p role="status" className="text-sm text-muted-foreground">{t('admin.suppliers.marketplace.searching')}</p>}
      {suppliers.data?.length === 0 && <p className="text-sm text-muted-foreground">{t('admin.suppliers.marketplace.empty')}</p>}
      {suppliers.isError && <p role="alert" className="text-sm text-destructive">{t('admin.suppliers.marketplace.searchError')}</p>}
      {suppliers.data && suppliers.data.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {suppliers.data.map((supplier) => (
            <li key={supplier.orgId} className="flex items-center gap-3 px-4 py-2.5 max-md:flex-wrap">
              <span className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere] max-md:basis-full">{supplier.legalName}</span>
              <Button variant={supplier.enabled ? 'outline' : 'ink'} size="sm" className="max-md:w-full" disabled={publish.isPending}
                onClick={() => publish.mutate({ orgId: supplier.orgId, enabled: !supplier.enabled })}>
                {t(supplier.enabled ? 'admin.suppliers.marketplace.unpublish' : 'admin.suppliers.marketplace.publish')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {publish.isError && <p role="alert" className="text-sm text-destructive">{t('admin.suppliers.marketplace.updateError')}</p>}
    </StaffCard>
  );
}
