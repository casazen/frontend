import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { propertySiteUrl } from '@/lib/booking-link';
import { isPropertyOnSite, isPropertyPublishable } from '@/lib/booking-url';
import { cn } from '@/lib/utils';
import { useSetPropertyOnSite } from '@/queries/use-properties';
import type { Property } from '@/types';
import { copySiteAddress } from '../domain/copy-site-address';
import type { OrgBookingSite } from '../domain/use-org-domain';

interface VetrinaPropertyRowProps {
  property: Property;
  bookingSite: OrgBookingSite;
  canReadProperty?: boolean;
  canPublish?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onLink: (property: Property) => void;
}

const TEXT_ACTION =
  'relative rounded-sm font-medium text-primary-text underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring after:absolute after:-inset-x-1.5 after:-inset-y-3 after:content-[""]';

function offSiteLabelKey(property: Property, publishable: boolean): string {
  if (publishable) return 'directBooking.hiddenFromSite';
  return property.isPaused ? 'directBooking.paused' : 'directBooking.incomplete';
}

export function VetrinaPropertyRow({ canReadProperty = false, canPublish = false, property, bookingSite, isSelected, onSelect, onLink }: VetrinaPropertyRowProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const setOnSite = useSetPropertyOnSite();

  const propertyUrl = propertySiteUrl(bookingSite.site, property);
  const state = { ...property, complianceStatus: property.complianceStatus ?? undefined };
  const publishable = isPropertyPublishable(state);
  const onSite = isPropertyOnSite(state);
  const canPrepareLink = onSite || canReadProperty;

  const handleCopy = async () => {
    if (!(await copySiteAddress(propertyUrl, bookingSite.status, t))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const separator = <span aria-hidden="true" className={cn(!onSite && 'max-sm:hidden')}>·</span>;

  return (
    <li className={cn('flex min-h-[3.75rem] items-center gap-3 px-3 py-2', isSelected && 'bg-primary-soft')}>
      {property.shortCode ? (
        <span className="inline-grid h-5 min-w-9 shrink-0 place-items-center rounded-sm border border-border-strong bg-muted px-1.5 font-mono text-[11px] font-bold tracking-wide">
          {property.shortCode}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        {onSite ? (
          <button
            type="button"
            data-testid="vetrina-property-row"
            aria-pressed={isSelected}
            onClick={() => onSelect(property.id)}
            className="relative block max-w-full rounded-sm text-left text-sm font-semibold wrap-anywhere hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring after:absolute after:-inset-x-1 after:-top-3 after:-bottom-0.5 after:content-['']"
          >
            {property.name}
          </button>
        ) : (
          <span className="block text-sm font-semibold wrap-anywhere">{property.name}</span>
        )}
        <div className="mt-0.5 flex min-w-0 items-center gap-x-1.5 gap-y-1 text-xs max-sm:flex-wrap sm:whitespace-nowrap text-muted-foreground">
          {onSite ? (
            <>
              <span className="sr-only" data-testid="property-publish-badge">{t('directBooking.published')}</span>
              <span className="min-w-0 truncate max-sm:hidden" title={propertyUrl}>{new URL(propertyUrl).pathname}</span>
              <button type="button" className={cn(TEXT_ACTION, 'sm:hidden')} onClick={() => onSelect(property.id)}>
                {t('directBooking.preview')}<span className="sr-only"> {property.name}</span>
              </button>
              {separator}
            </>
          ) : (
            <>
              <span className="min-w-0 sm:truncate" data-testid="property-publish-badge">{t(offSiteLabelKey(property, publishable))}</span>
              {canReadProperty ? (
                <>
                  {separator}
                  <Link to={`/app/short-rent/properties/${property.id}`} className={TEXT_ACTION}>
                    {t('directBooking.openListing')}<span className="sr-only"> {property.name}</span>
                  </Link>
                  {separator}
                </>
              ) : null}
            </>
          )}
          {canPrepareLink ? (
            <button type="button" className={TEXT_ACTION} data-testid="vetrina-property-booking-link" onClick={() => onLink(property)}>
              <span className="sm:hidden">{t('directBooking.bookingLinkShort')}</span>
              <span className="max-sm:hidden">{t('directBooking.bookingLinkAction')}</span>
              <span className="sr-only"> {property.name}</span>
            </button>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center">
        {onSite ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            data-testid="vetrina-property-copy-url"
            disabled={bookingSite.status === 'loading'}
            onClick={handleCopy}
            aria-label={t('directBooking.copyLink', { name: property.name })}
            title={t('directBooking.copyLink', { name: property.name })}
          >
            {copied ? <Check className="size-4 text-success-foreground" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          </Button>
        ) : null}
        {onSite ? (
          <Button asChild variant="ghost" size="icon" className="text-muted-foreground max-sm:hidden">
            <a
              href={propertyUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${t('directBooking.openPropertyPage')} · ${property.name}`}
              title={t('directBooking.openPropertyPage')}
            >
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </Button>
        ) : null}
        <Switch
          checked={onSite}
          disabled={!publishable || !canPublish || setOnSite.isPending}
          onCheckedChange={(next) => setOnSite.mutate({ id: property.id, name: property.name, onSite: next })}
          aria-label={t('directBooking.publishSwitch', { name: property.name })}
          data-testid="vetrina-property-publish"
          className="relative ms-2 data-[state=checked]:bg-success after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']"
        />
      </div>
    </li>
  );
}
