import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarCheck, Clock, MapPin, MessageSquare } from 'lucide-react';
import type { PublicSupplierService } from '@/api/public-supplier.api';
import { formatDuration, priceUnitLabel } from '@/features/supplier/services/lib/service-labels';
import { SupplierSiteContext, useSiteMoney } from '@/components/supplier-site/site-context';
import { usePublicSiteTokens } from '@/features/public-site/public-site-tokens';
import { isDisplayableMediaUrl } from '@/lib/media-url';
import { formatSlotLabel } from '@/lib/supplier-site/format';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';

interface ServiceCardProps {
  service: PublicSupplierService;
  showSlot: boolean;
  href: string;
  level?: 2 | 3;
}

/**
 * A service as the home shows it: its photo (or the fill of the trade), the name, two lines, how long it takes, the first free slot
 * and the price. "da" is always written: the supplements add to it. "IVA inclusa" only when the supplier declared it (D4): its
 * absence promises nothing.
 */
export function ServiceCard({ service, showSlot, href, level = 3 }: ServiceCardProps) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney();
  const Heading = level === 2 ? 'h2' : 'h3';
  const photo = service.photoUrls.find(isDisplayableMediaUrl) ?? null;
  const onQuote = service.requiresQuote || service.priceFromCents === null;
  const slot = showSlot && service.nextSlotUtc ? formatSlotLabel(service.nextSlotUtc, t, i18n.language) : '';
  const casazenTokens = usePublicSiteTokens();
  const comuni = useContext(SupplierSiteContext)?.model.comuni ?? [];
  const zone = casazenTokens && comuni[0]
    ? comuni.length > 1
      ? t('supplierSite.services.zoneMore', { place: comuni[0], count: comuni.length - 1 })
      : comuni[0]
    : '';

  return (
    <article className="vz-svc" data-testid={`supplier-site-service-${service.slug}`}>
      <div className="vz-svc__media vz-media"><ServiceCover name={service.name} category={service.category} photo={photo} /></div>
      <div className="vz-svc__body">
        <Heading className="vz-svc__title">
          <Link className="vz-stretch" to={href}>
            {service.name}
          </Link>
        </Heading>
        {zone ? (
          <p className="vz-svc__zone" data-testid="supplier-site-service-zone">
            <MapPin aria-hidden="true" />
            {zone}
          </p>
        ) : null}
        {service.summary ? <p className="vz-svc__short">{service.summary}</p> : null}
        <ul className="vz-svc__meta">
          {service.durationMinutes ? (
            <li>
              <Clock aria-hidden="true" />
              <span>{formatDuration(service.durationMinutes, t)}</span>
            </li>
          ) : null}
          {slot ? (
            <li>
              <CalendarCheck aria-hidden="true" />
              <span>{t('supplierSite.services.firstSlot', { when: slot })}</span>
            </li>
          ) : onQuote ? (
            <li>
              <MessageSquare aria-hidden="true" />
              <span>{t('supplierSite.services.quoteHint')}</span>
            </li>
          ) : null}
        </ul>
        <div className="vz-svc__foot">
          {onQuote ? (
            <p className="vz-price vz-price--quote">
              <strong>{t('supplier.services.price.onQuote')}</strong>
            </p>
          ) : (
            <p className="vz-price">
              <span className="vz-price__lead">{t('supplierSite.services.from')}</span>
              <strong>{siteMoney(service.priceFromCents ?? 0)}</strong>
              <small>{priceUnitLabel(service.priceUnit, t)}</small>
              {service.pricesIncludeVat ? <small className="vz-vat">{t('supplierSite.services.vatIncluded')}</small> : null}
            </p>
          )}
          <span className="vz-svc__go" aria-hidden="true">
            <ArrowRight />
          </span>
        </div>
      </div>
    </article>
  );
}
