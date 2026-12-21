import { useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { Button } from '@/components/ui/button';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { PlainSection } from '@/components/shared/calm';
import { Badge } from '@/components/ui/badge';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { displayableMediaUrls } from '@/lib/media-url';
import { coverageLabels } from '@/lib/supplier-coverage';
import { formatWorkDuration } from '@/lib/work-duration';
import type { SupplierPicker } from '@/types/service-request';
import { responseLabel, servicePriceLabel } from '../lib/supplier-labels';
import { VerifiedBadge } from './verified-badge';

/**
 * The parts of what a host reads about a supplier (MKT): the drawer of the quick look and the page of the supplier are made of the same
 * ones, so that what the drawer says is what the page says. Nothing about a commission (D3), nothing that is not measured (D24).
 */

export function SupplierPhotos({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();
  const urls = displayableMediaUrls(supplier.photoUrls).slice(0, 3);
  if (urls.length === 0) return null;

  return (
    <div className={urls.length === 1 ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-3 gap-2'}>
      {urls.map((url, index) => (
        <img
          key={url}
          src={url}
          alt={t('marketplace.drawer.photoAlt', { name: supplier.legalName, index: index + 1 })}
          loading="lazy"
          className={urls.length === 1 ? 'aspect-video w-full rounded-md object-cover' : 'aspect-[4/3] w-full rounded-md object-cover'}
        />
      ))}
    </div>
  );
}

export function SupplierTrust({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();
  const response = responseLabel(supplier, t);
  if (!supplier.verified && !response) return null;

  return (
    <div className="space-y-3">
      {supplier.verified ? (
        <div className="space-y-1" data-testid="marketplace-verified-note">
          <VerifiedBadge />
          <p className="text-sm text-foreground/70">{t('marketplace.drawer.verifiedExplanation')}</p>
        </div>
      ) : null}
      {response ? (
        <p className="break-words text-sm font-medium" data-testid="marketplace-supplier-response">
          {response}
        </p>
      ) : null}
    </div>
  );
}

export function SupplierAbout({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();
  if (!supplier.bio) return null;

  return (
    <PlainSection title={t('marketplace.drawer.about')}>
      <p className="whitespace-pre-line break-words text-sm text-foreground/80">{supplier.bio}</p>
    </PlainSection>
  );
}

export function SupplierServices({ supplier }: { supplier: SupplierPicker }) {
  const { t, i18n } = useTranslation();
  const [search] = useSearchParams();
  const canRequest = useContext(WorkspaceContext)?.hasPermission?.('short-rent', 'servicerequest.write') ?? false;
  const services = supplier.services ?? [];
  if (services.length === 0) return null;
  const propertyId = search.get('propertyId') ?? undefined;

  return (
    <PlainSection title={t('marketplace.drawer.services')}>
      <ServiceCatalog testId="marketplace-supplier-services" items={services.map(service => ({
        id: service.id, testId: `marketplace-service-${service.id}`, name: service.name, category: getServiceCategoryLabel(service.category, t),
        seller: supplier.legalName, photo: service.photoUrl, summary: service.summary,
        price: service.priceFromCents == null ? null : service.priceFromCents / 100,
        priceLabel: [servicePriceLabel(service, t, i18n.language, supplier.hostOrigin), service.durationMinutes ? formatWorkDuration(service.durationMinutes, t) : null].filter(Boolean).join(' · '),
      }))} renderAction={canRequest ? id => {
        const service = services.find(item => item.id === id);
        if (!service) return null;
        return (
          <Button asChild size="sm" className="min-h-11 w-full">
            <Link to={requestInterventionPath(propertyId, { supplierOrgId: supplier.orgId, serviceId: service.id, type: service.category })}
              aria-label={t('marketplace.supplier.requestService', { service: service.name })} data-testid={`marketplace-request-${service.id}`}>
              {t('marketplace.supplier.request')}
            </Link>
          </Button>
        );
      } : undefined} />
    </PlainSection>
  );
}

export function SupplierCoverage({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();
  const areas = [...coverageLabels(supplier.coverage, t), ...supplier.comuni];

  return (
    <PlainSection title={t('marketplace.drawer.coverage')}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt className="text-foreground/70">{t('marketplace.drawer.categories')}</dt>
        <dd className="flex flex-wrap gap-1">
          {supplier.categories.map((category) => (
            <Badge key={category} variant="outline" className="text-xs">
              {getServiceCategoryLabel(category, t)}
            </Badge>
          ))}
        </dd>
        {areas.length > 0 ? (
          <>
            <dt className="text-foreground/70">{t('marketplace.drawer.areas')}</dt>
            <dd className="break-words">{areas.join(', ')}</dd>
          </>
        ) : null}
      </dl>
    </PlainSection>
  );
}

export function SupplierContacts({ supplier }: { supplier: SupplierPicker }) {
  const { t } = useTranslation();

  return (
    <PlainSection title={t('marketplace.drawer.contacts')}>
      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <Phone aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <a href={`tel:${supplier.phone}`} className="min-w-0 break-words hover:underline">
            {supplier.phone}
          </a>
        </div>
        {supplier.hostOrigin === true ? <WhatsAppButton phone={supplier.phone} size="sm" testId="marketplace-supplier-whatsapp" /> : null}
        <div className="flex items-center gap-2">
          <Mail aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <a href={`mailto:${supplier.email}`} className="min-w-0 break-all hover:underline">
            {supplier.email}
          </a>
        </div>
      </div>
    </PlainSection>
  );
}
