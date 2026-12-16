import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { propertySiteUrl } from '@/lib/booking-link';
import { isPropertyPublishable } from '@/lib/booking-url';
import type { Property } from '@/types';
import { copySiteAddress } from '../domain/copy-site-address';
import type { OrgBookingSite } from '../domain/use-org-domain';
import { BookingLinkDialog } from './booking-link-dialog';

interface VetrinaPropertyRowProps {
  property: Property;
  bookingSite: OrgBookingSite;
  canReadProperty?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export function VetrinaPropertyRow({ canReadProperty, property, bookingSite, isSelected, onSelect }: VetrinaPropertyRowProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  const propertyUrl = propertySiteUrl(bookingSite.site, property);
  const publishable = isPropertyPublishable({
    isActive: property.isActive,
    isPaused: property.isPaused,
    complianceStatus: property.complianceStatus ?? undefined,
  });

  const handleCopy = async () => {
    if (!(await copySiteAddress(propertyUrl, bookingSite.status, t))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const name = (
    <>
      <span className="block text-sm font-semibold wrap-anywhere">{property.name}</span>
      <span className="block text-xs text-muted-foreground">
        <span className={publishable ? 'text-success-foreground' : undefined} data-testid="property-publish-badge">
          {publishable
            ? t('directBooking.published')
            : property.isPaused
              ? t('directBooking.paused')
              : t('directBooking.notPublished')}
        </span>
        {property.city ? ` · ${property.city}` : null}
      </span>
    </>
  );

  if (!publishable) {
    return (
      <div className="flex items-center justify-between gap-2 bg-muted/40 px-3 py-2">
        <div className="min-w-0">{name}</div>
        {canReadProperty && (
          <Link
            to={`/app/short-rent/properties/${property.id}`}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-primary-text hover:underline"
          >
            {t('directBooking.openListing')}
            <span className="sr-only"> {property.name}</span>
            <ArrowRight size={15} aria-hidden />
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={`flex flex-wrap items-center gap-x-1 px-2 py-1 hover:bg-muted/40 ${isSelected ? 'bg-primary/5' : ''}`}>
        <button
          type="button"
          data-testid="vetrina-property-row"
          aria-pressed={isSelected}
          onClick={() => onSelect(property.id)}
          className="min-h-11 min-w-24 flex-1 rounded-md px-1 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
        >
          {name}
        </button>
        <div className="flex flex-wrap items-center text-sm text-primary-text">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-2"
            data-testid="vetrina-property-copy-url"
            disabled={bookingSite.status === 'loading'}
            onClick={handleCopy}
          >
            {copied && <Check size={14} aria-hidden />}
            {t('directBooking.copyLink')}
            <span className="sr-only"> {property.name}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-2"
            data-testid="vetrina-property-booking-link"
            onClick={() => setLinkOpen(true)}
          >
            {t('directBooking.linksQr')}
            <span className="sr-only"> {property.name}</span>
          </Button>
          <a
            href={propertyUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('directBooking.openPropertyPage')} · ${property.name}`}
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
          >
            <ExternalLink size={16} aria-hidden />
          </a>
        </div>
      </div>
      <BookingLinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        property={property}
        publishable={publishable}
        bookingSite={bookingSite}
      />
    </>
  );
}
