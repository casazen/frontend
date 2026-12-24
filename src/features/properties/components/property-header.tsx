import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Archive, ArchiveRestore, Calendar, Check, CheckCircle2, ExternalLink, Settings, ShieldAlert, ShieldCheck } from 'lucide-react';
import { PageHeaderBar } from '@/components/layout/page-header-actions';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { propertySheetPath } from '@/features/settings-center/property-sheet/property-sheet-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { requiresItalianCin } from '@/lib/cin-format';
import type { PropertyStatus } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { usePropertyGroups } from '@/queries/use-property-sheet';
import type { Property, PropertyDetailDto } from '@/types';
import { propertyCalendarPath } from '../properties-paths';
import { PropertyCode } from './property-code';

const SMALL = 'text-[0.8125rem]';
const BAR_BUTTON = 'max-md:pointer-events-auto max-md:h-12 max-md:flex-1 max-md:text-sm';

interface PropertyTitleAsideProps {
  property: PropertyDetailDto;
  record: Property;
  status: PropertyStatus;
  archived: boolean;
  published: boolean;
  onEditCin?: () => void;
}

export function PropertyTitleAside({ property, record, status, archived, published, onEditCin }: PropertyTitleAsideProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <>
      <PropertyCode code={record.shortCode} className="max-md:order-first" />
      {archived ? (
        <StatusPill icon={Archive} data-testid="property-status">{t('propertySheet.archivedPill')}</StatusPill>
      ) : published ? (
        <StatusPill tone="success" icon={phone ? Check : CheckCircle2} data-testid="property-status">{t('property.detail.published')}</StatusPill>
      ) : (
        <StatusBadge kind="property" status={status} look="pill" data-testid="property-status" />
      )}
      {requiresItalianCin(property.country) && !archived ? <CinPill property={property} onEdit={onEditCin} /> : null}
    </>
  );
}

function CinPill({ property, onEdit }: { property: PropertyDetailDto; onEdit?: () => void }) {
  const { t } = useTranslation();
  const { cinStatus } = property;
  const label = t(`property.cin.badge.${cinStatus === 'Valid' ? 'valid' : cinStatus === 'Missing' ? 'missing' : 'invalid'}`);
  const pill = (
    <StatusPill
      tone={cinStatus === 'Valid' ? 'success' : cinStatus === 'Missing' ? 'warning' : 'danger'}
      icon={cinStatus === 'Valid' ? ShieldCheck : ShieldAlert}
      data-testid={onEdit ? undefined : 'property-header-cin'}
    >
      {label}
    </StatusPill>
  );
  if (!onEdit) return pill;
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={t('property.cin.badge.editAria', { label })}
      className="inline-flex items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
      data-testid="property-header-cin"
    >
      {pill}
    </button>
  );
}

export function PropertyHeaderFacts({ property, record, onEditCin }: { property: PropertyDetailDto; record: Property; onEditCin?: () => void }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const groups = usePropertyGroups(flags.plannerCompact === true && Boolean(record.groupId));
  const group = record.groupId ? groups.data?.find((item) => item.id === record.groupId) : undefined;
  const { standardOccupancy } = record;
  const guests =
    standardOccupancy && standardOccupancy !== property.maxGuests
      ? t('property.detail.header.guestsWithMax', { count: standardOccupancy, max: property.maxGuests })
      : t('property.detail.header.guests', { count: property.maxGuests });
  const italian = requiresItalianCin(property.country);

  return (
    <>
      {[record.provinceCode ? `${property.city} (${record.provinceCode})` : property.city, group && t('propertySheet.groupLabel', { name: group.name }), guests].filter(Boolean).join(' · ')}
      {italian && property.cinCode ? <><span className="max-md:hidden"> · </span><br className="md:hidden" /><span className="break-all font-mono text-[0.8125rem] max-md:text-xs max-md:leading-7 max-md:text-foreground">{property.cinCode}</span></> : null}
      {italian && onEditCin ? (
        <>
          {' · '}
          <button type="button" onClick={onEditCin} className="text-primary-text underline underline-offset-2 max-md:text-xs hover:no-underline focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11" data-testid="property-header-edit-cin">
            {t('property.detail.editCin')}
          </button>
        </>
      ) : null}
    </>
  );
}

interface PropertyHeaderActionsProps {
  propertyId: string;
  publicPath: string | null;
  canOpenPlanner: boolean;
  canConfigure: boolean;
  onRestore?: () => void;
}

export function PropertyHeaderActions({ propertyId, publicPath, canOpenPlanner, canConfigure, onRestore }: PropertyHeaderActionsProps) {
  const { t } = useTranslation();
  if (onRestore) {
    return (
      <PageHeaderBar mode="bar" className="flex gap-2">
        <Button type="button" size="sm" onClick={onRestore} className={cn(SMALL, BAR_BUTTON)} data-testid="property-restore">
          <ArchiveRestore aria-hidden="true" className="size-4" />
          {t('propertySheet.actions.unarchive')}
        </Button>
      </PageHeaderBar>
    );
  }
  return (
    <>
      {publicPath ? (
        <Button asChild variant="outline" size="sm" className={cn(SMALL, 'bg-card max-md:h-11 max-md:flex-row-reverse max-md:border-0 max-md:bg-transparent max-md:px-0 max-md:text-sm max-md:text-primary-text')}>
          <a href={publicPath} target="_blank" rel="noopener noreferrer" data-testid="host-public-site-link">
            <ExternalLink aria-hidden="true" className="size-4" />
            {t('property.detail.viewOnPublicSite')}
          </a>
        </Button>
      ) : null}
      {canOpenPlanner || canConfigure ? (
        <PageHeaderBar mode="bar" className="flex gap-2">
          {canOpenPlanner ? (
            <Button asChild variant="outline" size="sm" className={cn(SMALL, 'bg-card', BAR_BUTTON)}>
              <Link to={propertyCalendarPath(propertyId)} data-testid="property-planner">
                <Calendar aria-hidden="true" className="size-4" />
                {t('propertySheet.planner')}
              </Link>
            </Button>
          ) : null}
          {canConfigure ? (
            <Button asChild variant="ink" size="sm" className={cn(SMALL, BAR_BUTTON, 'max-md:bg-primary')}>
              <Link to={propertySheetPath(propertyId)} data-testid="property-configure">
                <Settings aria-hidden="true" className="size-4" />
                {t('property.detail.configure')}
              </Link>
            </Button>
          ) : null}
        </PageHeaderBar>
      ) : null}
    </>
  );
}
