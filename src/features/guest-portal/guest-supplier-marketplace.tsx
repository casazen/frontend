import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useEffect, useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatWorkDuration } from '@/lib/work-duration';
import { orderMoney } from './guest-supplier-order-model';

interface SupplierCardData {
  orgId: string;
  name: string;
  logoUrl: string | null;
  photoUrl: string | null;
  servicesCount: number;
}

interface MarketplaceService {
  currency?: string;
  id: string;
  name: string;
  category: string;
  supplierOrgId: string;
  supplierName: string;
  supplierLogoUrl: string | null;
  description: string | null;
  photoUrl: string | null;
  priceFromCents: number | null;
  priceOnQuote: boolean;
  durationMinutes: number | null;
  purchaseCount: number;
  rankingScore: number | null;
  commissionBasisPoints: number;
  configured: boolean;
  enabled: boolean;
}

interface MarketplaceView {
  suppliers: SupplierCardData[];
  services: MarketplaceService[];
}

type SaveOffer = (id: string, commissionBasisPoints: number, enabled: boolean) => void;

function marketplaceParams(supplier: SupplierCardData | null, term: string): Record<string, string> {
  const params: Record<string, string> = {};
  if (supplier) params.supplierOrgId = supplier.orgId;
  if (term) params.search = term;
  return params;
}

export function MarketplaceBrowser({ endpoint, busy, save }: { endpoint: string; busy: boolean; save: SaveOffer }) {
  const { t, i18n } = useTranslation();
  const suppliersId = useId();
  const servicesId = useId();
  const [supplier, setSupplier] = useState<SupplierCardData | null>(null);
  const [term, setTerm] = useState('');
  const [input, setInput] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(input.trim().length >= 2 ? input.trim() : ''), 250);
    return () => window.clearTimeout(timer);
  }, [input]);
  const query = useQuery({
    queryKey: ['guest-supplier-marketplace-view', endpoint, supplier?.orgId ?? null, term],
    queryFn: ({ signal }) => ApiClient.get<MarketplaceView>(`${endpoint}/marketplace`, marketplaceParams(supplier, term), { signal }),
    retry: false,
  });
  const data = query.data;
  const filtered = supplier !== null || term !== '';

  function show(next: SupplierCardData | null) {
    setSupplier(next);
    setTerm('');
    setInput('');
  }

  return (
    <div className="grid gap-4">
      <form className="grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
        event.preventDefault();
        setTerm(String(new FormData(event.currentTarget).get('search')).trim());
      }}>
        <label>{t('supplier.trusted.findServices')}
          <Input name="search" type="search" value={input} onChange={e => setInput(e.target.value)} minLength={2} maxLength={100} className="min-h-11" />
        </label>
        <Button className="min-h-11 self-end" variant="outline">{t('supplier.trusted.marketSearch')}</Button>
      </form>
      {filtered && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="ghost" className="min-h-11 px-2" onClick={() => show(null)}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('supplier.trusted.marketBack')}
          </Button>
          {supplier && (
            <div className="flex min-w-0 items-center gap-2">
              <LogoBadge url={supplier.logoUrl} />
              <h3 id={servicesId} className="min-w-0 break-words text-lg font-semibold">{supplier.name}</h3>
            </div>
          )}
        </div>
      )}
      {query.isPending && <p role="status">{t('supplier.trusted.marketLoading')}</p>}
      {query.isError && <p role="alert">{t('supplier.trusted.marketLoadError')}</p>}
      {data && !supplier && data.suppliers.length > 0 && (
        <section aria-labelledby={suppliersId} className="grid gap-3">
          <h3 id={suppliersId} className="font-semibold">{t('supplier.trusted.marketSuppliers')}</h3>
          <ul role="list" className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
            {data.suppliers.map((item) => <SupplierCard key={item.orgId} supplier={item} onOpen={show} />)}
          </ul>
        </section>
      )}
      {data && data.services.length > 0 && (
        <section aria-labelledby={servicesId} className="grid gap-3">
          {!supplier && (
            <h3 id={servicesId} className="font-semibold">
              {t(term ? 'supplier.trusted.marketServices' : 'supplier.trusted.marketRecommended')}
            </h3>
          )}
          <ServiceCatalog key={supplier?.orgId ?? term} search={false} items={data.services.map(service => ({
            id: service.id, name: service.name, category: getServiceCategoryLabel(service.category, t),
            seller: service.supplierName, summary: service.description, photo: service.photoUrl, active: service.enabled,
            status: t(service.enabled ? 'serviceCatalog.visible' : 'serviceCatalog.hidden'),
            price: service.priceFromCents == null ? null : service.priceFromCents / 100,
            priceLabel: service.priceOnQuote ? t('supplier.trusted.marketPriceOnQuote') : service.priceFromCents == null ? undefined :
              t('supplier.trusted.marketPriceFrom', { price: orderMoney(service.priceFromCents, i18n.language, service.currency) }),
          }))} renderAction={id => <ServiceActions service={data.services.find(item => item.id === id)!} busy={busy} save={save} />} />
        </section>
      )}
      {data && data.services.length === 0 && (supplier || data.suppliers.length === 0) && (
        <p role="status">{t(filtered ? 'supplier.trusted.noMatches' : 'supplier.trusted.marketEmpty')}</p>
      )}
    </div>
  );
}

function LogoBadge({ url, className }: { url: string | null; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-card', className)}>
      {url
        ? <img src={url} alt="" loading="lazy" className="size-full object-contain p-1" />
        : <Store className="size-1/2 text-muted-foreground" />}
    </span>
  );
}

function SupplierCard({ supplier, onOpen }: { supplier: SupplierCardData; onOpen: (supplier: SupplierCardData) => void }) {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <li className="w-56 shrink-0 snap-start">
      <article aria-labelledby={titleId} className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
        {supplier.photoUrl ? (
          <div className="relative aspect-video bg-muted">
            <img src={supplier.photoUrl} alt={supplier.name} loading="lazy" className="size-full object-cover" />
            {supplier.logoUrl && <LogoBadge url={supplier.logoUrl} className="absolute bottom-2 left-2 shadow-sm" />}
          </div>
        ) : (
          <div className="flex aspect-video items-center justify-center bg-muted">
            <LogoBadge url={supplier.logoUrl} className="size-16" />
          </div>
        )}
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h4 id={titleId} className="break-words font-semibold leading-snug">{supplier.name}</h4>
          <p className="text-sm text-muted-foreground">{t('supplier.trusted.marketServicesCount', { count: supplier.servicesCount })}</p>
          <Button type="button" variant="outline" className="mt-auto min-h-11" aria-describedby={titleId} onClick={() => onOpen(supplier)}>
            {t('supplier.trusted.marketViewServices')}
          </Button>
        </div>
      </article>
    </li>
  );
}

function ServiceActions({ service, busy, save }: { service: MarketplaceService; busy: boolean; save: SaveOffer }) {
  const { t } = useTranslation();
  const rate = service.commissionBasisPoints;
  return <div className="grid gap-2">
          {service.durationMinutes ? <small>{formatWorkDuration(service.durationMinutes, t)}</small> : null}
          {service.purchaseCount > 0 && (
            <Badge variant="secondary" className="w-fit">{t('supplier.trusted.marketPurchased', { count: service.purchaseCount })}</Badge>
          )}
          <p className="text-xs text-muted-foreground">{t('supplier.trusted.platformRate', { rate: rate / 100 })}</p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            {!service.configured && (
              <Button type="button" className="min-h-11" disabled={busy} onClick={() => save(service.id, rate, true)}>
                {t('supplier.trusted.marketAdd')}
              </Button>
            )}
            {service.configured && !service.enabled && (
              <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => save(service.id, rate, true)}>
                {t('supplier.trusted.marketEnable')}
              </Button>
            )}
            {service.configured && service.enabled && (
              <>
                <StatusPill tone="success" icon={Check}>{t('supplier.trusted.marketActive')}</StatusPill>
                <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => save(service.id, rate, false)}>
                  {t('supplier.trusted.marketDisable')}
                </Button>
              </>
            )}
          </div>
    </div>;
}
