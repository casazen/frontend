import { useContext } from 'react';
import { Link, Navigate, UNSAFE_DataRouterContext, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Archive, ArrowLeft, ArrowUpRight, CalendarRange, Check, ChevronRight, Eye } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { usePageTitle } from '@/hooks/use-page-title';
import { isValidCin } from '@/lib/cin-format';
import { cn } from '@/lib/utils';
import { useProperty } from '@/queries/use-properties';
import { usePropertyCompleteness, usePropertyGroups } from '@/queries/use-property-sheet';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { houseGuidePath } from '@/features/properties/properties-paths';
import { canOpenHouseGuide } from '@/features/settings/property-settings-options';
import type { Property } from '@/types';
import type { PropertyCompleteness } from '@/types/property-sheet.types';
import { SHEET_SECTIONS, isSheetSection, propertySheetPath, sectionState, sheetSectionLabelKey, type SheetSectionSlug } from './property-sheet-model';
import { SheetGeneralSection } from './sheet-general-section';
import { SheetComplianceSection } from './sheet-compliance-section';
import { SheetEditorSection } from './sheet-editor-section';
import { SheetAccessSection } from './sheet-access-section';
import { SheetTextsSection } from './sheet-texts-section';
import { SheetDirtyProvider } from './sheet-dirty';
import { PropertySheetActions } from './property-sheet-actions';
import { useSheetDirty } from './sheet-dirty-context';

const HOUSE_GUIDE_OPTION = 'house-guide';

export function PropertySheetPage() {
  const { propertyId = '', section } = useParams<{ propertyId: string; section?: string }>();
  const { t } = useTranslation();
  const property = useProperty(propertyId);
  const completeness = usePropertyCompleteness(propertyId);
  if (!isSheetSection(section)) return <Navigate to={propertySheetPath(propertyId)} replace />;
  if (property.isPending) {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <span className="sr-only">{t('propertySheet.loading')}</span>
        <Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (property.isError || !property.data) {
    return <ErrorState title={t('propertySheet.loadError')} error={property.error} onRetry={() => void property.refetch()} />;
  }
  return (
    <SheetDirtyProvider>
      <PropertySheet property={property.data} completeness={completeness.data} section={section} />
    </SheetDirtyProvider>
  );
}

function PropertySheet({ property, completeness, section }: { property: Property; completeness?: PropertyCompleteness; section: SheetSectionSlug }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  // The house guide has its own page (the one the guest portal links to): the sheet points to it after the access, never a second form.
  const houseGuide = canOpenHouseGuide(hasPermission, flags, canOpen) ? houseGuidePath(property.id) : null;
  const groups = usePropertyGroups(flags.plannerCompact);
  const group = groups.data?.find((item) => item.id === property.groupId);
  const current = SHEET_SECTIONS.find((item) => item.slug === section)!;
  const sectionTitle = t(sheetSectionLabelKey(section));
  usePageTitle(`${sectionTitle} · ${property.name}`);
  const cinValid = isValidCin(property.cinCode);
  const canWrite = hasPermission('short-rent', 'property.write');

  return (
    <div className="min-w-0 space-y-4" data-testid="property-sheet">
      <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link to={SETTINGS_ROOT} className="inline-flex min-h-11 items-center gap-2 font-medium text-foreground hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />{t('settingsCenter.title')}
        </Link>
        <ChevronRight aria-hidden="true" className="size-4" />
        <Link to={`${SETTINGS_ROOT}/properties`} className="hover:underline">{t('settingsCenter.sections.properties.title')}</Link>
        <ChevronRight aria-hidden="true" className="size-4" />
        <span aria-current="page" className="text-foreground">{property.name}</span>
      </nav>

      <header className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold">{property.name}</h1>
            {property.shortCode && <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold" title={t('propertySheet.shortCode')}>{property.shortCode}</span>}
            {flags.propertyGeneralDetails && property.archivedAt && (
              <StatusPill tone="neutral" icon={Archive} data-testid="property-sheet-archived">{t('propertySheet.archivedPill')}</StatusPill>
            )}
            {property.cinCode && (
              <StatusPill tone={cinValid ? 'success' : 'danger'} icon={cinValid ? Check : AlertTriangle}>
                {t(cinValid ? 'propertySheet.cinValid' : 'propertySheet.cinInvalid')}
              </StatusPill>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {[property.address && `${property.address}, ${property.postalCode} ${property.city}`, group && t('propertySheet.groupLabel', { name: group.name }),
              t('propertySheet.maxGuests', { count: property.maxGuests }), property.currency].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="min-h-11">
            <Link to={`/app/short-rent/properties/${encodeURIComponent(property.id)}`}><Eye aria-hidden="true" />{t('propertySheet.overview')}</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="min-h-11">
            <Link to={`/app/short-rent/bookings/calendar?propertyId=${encodeURIComponent(property.id)}`}><CalendarRange aria-hidden="true" />{t('propertySheet.planner')}</Link>
          </Button>
          {flags.propertyGeneralDetails && canWrite && <PropertySheetActions property={property} />}
        </div>
      </header>

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label={t('propertySheet.menuLabel')} className="hidden rounded-xl border bg-card p-2 xl:block" data-testid="property-sheet-menu">
          <ul>
            {SHEET_SECTIONS.map((item) => {
              const state = sectionState(completeness, item.key);
              const active = item.slug === section;
              return (
                <li key={item.slug}>
                  <Link
                    to={propertySheetPath(property.id, item.slug)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center gap-2 rounded-lg border-s-2 border-transparent px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active && 'border-s-primary bg-muted font-semibold',
                    )}
                  >
                    <NavIcon name={item.icon} className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">{t(sheetSectionLabelKey(item.slug))}</span>
                    <SectionStatus status={state.status} count={state.count} missing={state.missing.length} />
                  </Link>
                  {item.slug === 'access' && houseGuide && (
                    <Link
                      to={houseGuide}
                      className="flex min-h-11 items-center gap-2 rounded-lg border-s-2 border-transparent px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      data-testid="property-sheet-house-guide"
                    >
                      <NavIcon name="BookOpen" className="size-4 shrink-0" />
                      <span className="min-w-0 flex-1">{t('propertySheet.houseGuide')}</span>
                      <ArrowUpRight aria-hidden="true" className="size-4 text-muted-foreground" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <label className="grid gap-1 text-sm font-medium xl:hidden">
          {t('propertySheet.menuLabel')}
          <select
            className="min-h-11 w-full rounded-lg border bg-card px-3"
            value={section}
            onChange={(event) => navigate(event.target.value === HOUSE_GUIDE_OPTION && houseGuide
              ? houseGuide
              : propertySheetPath(property.id, event.target.value as SheetSectionSlug))}
            data-testid="property-sheet-select"
          >
            {SHEET_SECTIONS.flatMap((item) => [
              <option key={item.slug} value={item.slug}>{t(sheetSectionLabelKey(item.slug))}</option>,
              ...(item.slug === 'access' && houseGuide ? [<option key={HOUSE_GUIDE_OPTION} value={HOUSE_GUIDE_OPTION}>{t('propertySheet.houseGuide')}</option>] : []),
            ])}
          </select>
        </label>
        <section aria-label={sectionTitle} className="min-w-0 space-y-4">
          <SectionBody property={property} completeness={completeness} section={current.slug} />
        </section>
      </div>
      <LeaveGuard />
    </div>
  );
}

function SectionBody({ property, completeness, section }: { property: Property; completeness?: PropertyCompleteness; section: SheetSectionSlug }) {
  if (section === 'general') return <SheetGeneralSection key={`${property.id}:${completeness ? 'times' : 'pending'}`} property={property} times={completeness?.times} />;
  if (section === 'compliance') return <SheetComplianceSection property={property} />;
  if (section === 'access') return <SheetAccessSection property={property} />;
  if (section === 'texts') return <SheetTextsSection property={property} state={sectionState(completeness, 'texts')} />;
  const key = SHEET_SECTIONS.find((item) => item.slug === section)?.key ?? null;
  return <SheetEditorSection property={property} section={section} state={sectionState(completeness, key)} />;
}

export function SectionStatus({ status, count, missing }: { status: string | null; count: number | null; missing: number }) {
  const { t } = useTranslation();
  if (status === 'Complete') return <span className="inline-flex items-center gap-1 text-xs text-success-foreground"><Check aria-hidden="true" className="size-3.5" />{t('propertySheet.status.complete')}</span>;
  if (status === 'ToComplete') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-foreground">
        <AlertTriangle aria-hidden="true" className="size-3.5" />{t('propertySheet.status.toComplete', { count: Math.max(missing, 1) })}
      </span>
    );
  }
  if (status === 'NotIncluded') return <span className="text-xs text-muted-foreground">{t('propertySheet.status.notIncluded')}</span>;
  if (count !== null) return <span className="text-xs text-muted-foreground">{count}</span>;
  return null;
}

/** Leaving the sheet with unsaved changes asks first. */
function LeaveGuard() {
  const router = useContext(UNSAFE_DataRouterContext);
  return router ? <RoutedLeaveGuard /> : null;
}

function RoutedLeaveGuard() {
  const { t } = useTranslation();
  const dirty = useSheetDirty();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty.changes.length > 0 && currentLocation.pathname !== nextLocation.pathname);
  if (blocker.state !== 'blocked') return null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) blocker.reset(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('propertySheet.leave.title')}</DialogTitle>
          <DialogDescription>{t('propertySheet.leave.description', { changes: dirty.changes.join(', ') })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => blocker.reset()}>{t('propertySheet.leave.stay')}</Button>
          <Button type="button" variant="destructive" onClick={() => { dirty.clear(); blocker.proceed(); }}>{t('propertySheet.leave.discard')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
