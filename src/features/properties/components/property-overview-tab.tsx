import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Banknote, BrushCleaning, Building2, CalendarClock, CheckCircle2, CircleOff, Clock, ExternalLink, Globe, History, Info, NotebookPen, Pencil, ScrollText, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { IconFact, IconFacts, InfoCard } from '@/components/shared/calm';
import { ManualHint } from '@/components/shared/manual-hint';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { FACT_LINK } from '@/features/bookings/components/booking-facts';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { isValidCin, requiresItalianCin } from '@/lib/cin-format';
import { cn, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import type { PropertyDetailDto } from '@/types';
import { PRICING_SECTION_ID } from '../lib/property-sheet';
import { propertyEditPath, propertyPricingPath, propertyTabPath } from '../properties-paths';
import { MultiChannelStatus } from './multi-channel-status';
import { PropertyAmenitiesGrid } from './property-amenities-grid';
import { PropertyCinBadge } from './property-cin-badge';
import { PropertyPhotoMosaic } from './property-photo-mosaic';

interface PropertyOverviewTabProps {
  property: PropertyDetailDto;
  /** `property.write`: the photos, the data and the CIN can be changed from here (the API asks for the same permission). */
  canWrite: boolean;
  /** The page of the property on the booking site, when a guest can open it (it is published); nothing otherwise. */
  publicPath: string | null;
  /** The cards of the side column that belong to other features (the police and ISTAT send, the welcome QR). */
  children?: ReactNode;
}

// A long description is cut after a few lines: the column stays as tall as the one beside it, and the whole text is one click away.
const LONG_DESCRIPTION = 320;

export function PropertyOverviewTab({ property, canWrite, publicPath, children }: PropertyOverviewTabProps) {
  const { t } = useTranslation();
  // The listing on the channels is told only where the channel manager is connected: its endpoints answer 404 otherwise.
  const channels = useCommercialModule('channels');
  const connectorOn = useFeatureFlags().flags.octorateConnector && channels;

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @4xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @4xl:items-start">
        <div className="min-w-0 space-y-4">
          <PropertyPhotoMosaic photoUrls={property.photoUrls} name={property.name} galleryHref={propertyTabPath(property.id, 'photos')} canEdit={canWrite} />
          <PropertyAbout property={property} canWrite={canWrite} />
          <PropertyAmenitiesGrid amenities={property.amenities} />
        </div>

        <div className="min-w-0 space-y-4">
          <PropertyFacts property={property} canWrite={canWrite} publicPath={publicPath} />
          <PropertyPricing property={property} />
          {connectorOn ? (
            <InfoCard icon={Share2} title={t('property.detail.sections.channels')} data-testid="property-channels">
              <MultiChannelStatus propertyId={property.id} canWrite={canWrite} cinValid={!requiresItalianCin(property.country) || isValidCin(property.cinCode)} />
            </InfoCard>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}

function PropertyAbout({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const description = property.description?.trim() ?? '';
  const rules = property.houseRules?.trim() ?? '';
  if (!description && !rules && !canWrite) return null;
  const long = description.length > LONG_DESCRIPTION;

  return (
    <InfoCard
      icon={NotebookPen}
      title={t('property.detail.description')}
      action={canWrite ? { label: t('property.detail.edit'), href: propertyEditPath(property.id), testId: 'property-edit-description' } : undefined}
      data-testid="property-about"
    >
      {description ? (
        <div className="space-y-1">
          <p className={cn('whitespace-pre-line break-words text-sm leading-relaxed text-foreground/85', long && !expanded && 'line-clamp-4')}>{description}</p>
          {long ? (
            <Button type="button" variant="ghost" size="sm" className="-ms-2 min-h-11 px-2 text-primary-text" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? t('property.detail.readLess') : t('property.detail.readMore')}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="flex items-start gap-2 text-sm text-foreground/70">
          <Pencil aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t('property.detail.noDescription')}
        </p>
      )}
      {rules ? (
        <div className="flex items-start gap-3 rounded-xl bg-background px-3 py-2.5">
          <span aria-hidden="true" className="cz-icon-tile rounded-lg bg-info-soft text-info-foreground [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]">
            <ScrollText strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t('property.form.houseRules')}</p>
            <p className="whitespace-pre-line break-words text-sm text-foreground/80">{rules}</p>
          </div>
        </div>
      ) : null}
    </InfoCard>
  );
}

function PropertyFacts({ property, canWrite, publicPath }: { property: PropertyDetailDto; canWrite: boolean; publicPath: string | null }) {
  const { t } = useTranslation();
  return (
    <InfoCard
      icon={Building2}
      title={t('property.detail.sections.data')}
      action={canWrite ? { label: t('property.detail.edit'), href: propertyEditPath(property.id) } : undefined}
    >
      <IconFacts className="space-y-3">
        {requiresItalianCin(property.country) ? (
          <IconFact icon={ShieldCheck} label={t('property.drawer.cin')}>
            <PropertyCinBadge cinStatus={property.cinStatus} cinCode={property.cinCode} />
          </IconFact>
        ) : null}
        <IconFact icon={Clock} label={t('property.info.timezone')}>
          {property.timezone}
        </IconFact>
        {publicPath ? (
          <IconFact icon={Globe} label={t('property.detail.onSite')}>
            <a href={publicPath} target="_blank" rel="noopener noreferrer" className={FACT_LINK} data-testid="host-public-site-link">
              {t('property.detail.viewOnPublicSite')}
              <ExternalLink aria-hidden="true" className="ml-1.5 size-4 shrink-0" />
            </a>
          </IconFact>
        ) : null}
      </IconFacts>
      {property.cinIstatMismatch ? (
        <div className="flex flex-wrap items-center gap-1" role="note" data-testid="property-cin-istat-mismatch">
          <StatusPill tone="info" icon={Info}>
            {t('property.cin.istatMismatchShort')}
          </StatusPill>
          <ManualHint page="cin-identificazione-ticino" anchor="cin-cosa-e-e-cosa-controlla-casazen" title={t('property.drawer.cin')}>
            {t('property.cin.istatMismatch')}
          </ManualHint>
        </div>
      ) : null}
    </InfoCard>
  );
}

function PropertyPricing({ property }: { property: PropertyDetailDto }) {
  const { t } = useTranslation();
  const suggestions = property.pricingAdapterSummary;

  const revenue = useCommercialModule('revenue');

  return (
    <InfoCard
      id={PRICING_SECTION_ID}
      className="scroll-mt-6"
      icon={Banknote}
      title={t('property.detail.sections.pricing')}
      action={revenue ? { label: t('property.detail.managePricing'), href: propertyPricingPath(property.id), testId: 'property-manage-pricing' } : undefined}
    >
      <div className="min-w-0 rounded-xl bg-gradient-to-br from-primary-soft to-warning-soft px-4 py-3">
        <p className="text-sm text-foreground/75">{t('property.info.nightlyRate')}</p>
        <p className="break-words text-3xl font-bold tabular-nums tracking-tight">{formatCurrency(property.nightlyRate, property.currency)}</p>
      </div>
      <dl className="grid min-w-0 grid-cols-2 gap-2">
        <PriceFigure icon={BrushCleaning} label={t('property.info.cleaning')} value={formatCurrency(property.cleaningFee, property.currency)} />
        <PriceFigure icon={ShieldCheck} label={t('property.info.deposit')} value={formatCurrency(property.damageDeposit, property.currency)} />
      </dl>
      {revenue && <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-3">
        <span className="flex items-center gap-1.5 text-sm">
          <Sparkles aria-hidden="true" className="size-4 shrink-0 text-warning-foreground" />
          {t('property.pricing.title')}
        </span>
        {suggestions.isEnabled ? (
          <StatusPill tone="success" icon={CheckCircle2}>
            {t('property.pricing.on')}
          </StatusPill>
        ) : (
          <StatusPill icon={CircleOff}>{t('property.pricing.off')}</StatusPill>
        )}
      </div>}
      {revenue && suggestions.isEnabled ? (
        <IconFacts layout="inline">
          <IconFact icon={History} label={t('property.pricing.lastAdaptation')}>
            {suggestions.lastAdaptedAt ? formatDateTime(suggestions.lastAdaptedAt) : '—'}
          </IconFact>
          <IconFact icon={CalendarClock} label={t('property.pricing.nextRun')}>
            {suggestions.nextRunOn ? formatDate(suggestions.nextRunOn) : '—'}
          </IconFact>
        </IconFacts>
      ) : null}
    </InfoCard>
  );
}

function PriceFigure({ icon: Icon, label, value }: { icon: typeof Banknote; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-background px-3 py-2">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-foreground/70">
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 break-words">{label}</span>
      </dt>
      <dd className="mt-0.5 break-words text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
