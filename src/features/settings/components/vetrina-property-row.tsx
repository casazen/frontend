import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, ExternalLink, MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const preparingLink = useRef(false);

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

  return (
    <>
      {!publishable ? (
        <div className="flex flex-wrap items-center gap-2 bg-muted/40 px-3 py-2">
          <div className="min-w-24 flex-1">{name}</div>
          {canReadProperty && (
            <div className="flex items-center gap-2">
              <Link
                to={`/app/short-rent/properties/${property.id}`}
                className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text hover:underline"
              >
                {t('directBooking.openListing')}
                <span className="sr-only"> {property.name}</span>
                <ArrowRight size={15} aria-hidden />
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button ref={menuTrigger} type="button" variant="ghost" size="icon" className="size-11"
                    aria-label={t('listView.row.more', { name: property.name })}>
                    <MoreHorizontal aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-w-[min(18rem,90vw)]" onCloseAutoFocus={(event) => {
                  if (!preparingLink.current) return;
                  event.preventDefault();
                  preparingLink.current = false;
                  menuTrigger.current?.focus();
                  setLinkOpen(true);
                }}>
                  <DropdownMenuLabel className="font-normal text-muted-foreground">
                    {t('directBooking.bookingLink.notPublished')}
                  </DropdownMenuLabel>
                  <DropdownMenuItem className="min-h-11" onSelect={() => { preparingLink.current = true; }}>
                    {t('directBooking.linksQr')}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-11" disabled={bookingSite.status === 'loading'} onSelect={() => void handleCopy()}>
                    {t('directBooking.copyLink')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      ) : (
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
      )}
      <BookingLinkDialog
        open={linkOpen && (publishable || !!canReadProperty)}
        onOpenChange={setLinkOpen}
        property={property}
        publishable={publishable}
        bookingSite={bookingSite}
      />
    </>
  );
}
