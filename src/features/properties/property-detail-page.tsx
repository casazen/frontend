import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, Building2, Cable, FileText, Images, Pause, Pencil, Plus, Power, Settings2, Trash2, Wrench } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, type TabItem } from '@/components/ui/tabs';
import { ConnectionHealthPanel } from '@/features/compliance/components/connection-health-panel';
import { CONNECTION_HEALTH_SECTION } from '@/features/compliance/lib/connection-health-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { propertySheetPath } from '@/features/settings-center/property-sheet/property-sheet-model';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { getHttpStatus } from '@/lib/api-errors';
import { buildPropertyBookingPath, isPropertyPublishable } from '@/lib/booking-url';
import { propertyStatus } from '@/lib/status-dictionary';
import { useUpdatePropertyCin } from '@/queries/use-cin';
import {
  useActivateProperty,
  useDeleteProperty,
  usePauseProperty,
  useProperty,
  usePropertyDetail,
} from '@/queries/use-properties';
import { useCurrentUser } from '@/queries/use-users';
import { IcalSettings } from './components/ical-settings';
import { PropertyActivityTab } from './components/property-activity-tab';
import { PropertyCinDialog } from './components/property-cin-dialog';
import { PropertyTaxRateDialog } from './components/property-tax-rate-dialog';
import { PropertyDocumentsTab } from './components/property-documents-tab';
import { PropertyHero } from './components/property-hero';
import { PropertyNextStep } from './components/property-next-step';
import { PropertyOtaSummary } from './components/property-ota-summary';
import { PropertyOverviewTab } from './components/property-overview-tab';
import { PropertyPhotoManager } from './components/property-photo-manager';
import { PropertySheetStatusCard } from './components/property-sheet-status-card';
import { WelcomeQrCard } from './components/welcome-qr-card';
import { PRICING_SECTION_ID, propertyPanelOf, type PropertyPanel } from './lib/property-sheet';
import { longRentPropertyPath } from './long-rent/paths';
import { ScheduledChangeNotice } from './mode/components/scheduled-change-notice';
import { useModeChangeMenuItems } from './mode/use-mode-entry';
import { PROPERTIES_PATH, propertyEditPath, propertyNewBookingPath, propertyServiceRequestPath } from './properties-paths';
import { formatPropertyLocation } from './property-location';

function PropertyDetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="property-detail-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-28 w-full rounded-2xl motion-reduce:animate-none" />
        <Skeleton className="h-11 w-full max-w-2xl rounded-xl motion-reduce:animate-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          <Skeleton className="h-4 w-11/12 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

/**
 * `/app/short-rent/properties/:id`: one property (SR-07d, a restyling: the same data, the same endpoints, the same permissions).
 * The header says which property it is and where, with its state and the "⋯" menu of the other actions; under it the strip
 * with the cover and the numbers of the property, then the tabs Panoramica, Foto, Prenotazioni e interventi, Calendari and
 * Documenti e adempimenti, across the whole width. Panoramica opens with the one highlighted block, "Cosa fare ora". The tab is in the address (`?tab=`): the six values of the old page
 * still open the right place (`pricing` is a section of Panoramica, `cin` one of Documenti e adempimenti).
 */
export function PropertyDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const panel = propertyPanelOf(tabParam);
  // `?section=connection-health` (the button «Attiva l'invio» of the cockpit and of the To do for who may not open its wizard, and the way back from the wizard): the panel that tells the police and ISTAT send.
  const scrollToHealth = searchParams.get('section') === CONNECTION_HEALTH_SECTION && panel === 'info';
  const [cinDialogOpen, setCinDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Read again whenever the page opens: the activation, the CIN or the pause change on other pages, where these are not watched.
  const detail = usePropertyDetail(id, { fresh: true });
  const record = useProperty(id, { fresh: true });
  const { org } = useCurrentUser();
  const operations = useCommercialModule('operations');
  const directBooking = useCommercialModule('direct-booking');
  const compliance = useCommercialModule('compliance');
  const updateCin = useUpdatePropertyCin();
  const pauseProperty = usePauseProperty();
  const activateProperty = useActivateProperty();
  const deleteProperty = useDeleteProperty();
  const { otaPartnerApi: otaEnabled, crmMarketing: crmEnabled, unifiedNavigation } = useFeatureFlags().flags;
  const { hasPermission } = useWorkspace();
  // The configuration of the property is its sheet in Impostazioni, which only the agency admin opens: here only the way there.
  const canConfigure = unifiedNavigation === true && canManageSettings(hasPermission);
  const modeChangeItems = useModeChangeMenuItems('short-rent', id);

  const property = detail.data;
  const failed = detail.isError ? detail : record.isError ? record : null;
  const loadFailed = Boolean(failed && getHttpStatus(failed.error) !== 404);
  // The sections exist only while the page itself shows: not on the skeleton, which waits for the record as well as the detail, and not
  // on the error a failed reload shows over data still in the cache. A scroll asked for before then would find nothing and never run again.
  const pageShown = !detail.isLoading && !record.isLoading && !loadFailed && property !== undefined && record.data !== undefined;
  const scrollToPricing = tabParam === 'pricing' && pageShown;
  useEffect(() => {
    if (scrollToPricing) document.getElementById(PRICING_SECTION_ID)?.scrollIntoView?.({ block: 'start' });
  }, [scrollToPricing]);
  const scrollToConnectionHealth = scrollToHealth && pageShown;
  useEffect(() => {
    if (!scrollToConnectionHealth) return;
    const section = document.getElementById(CONNECTION_HEALTH_SECTION);
    section?.scrollIntoView?.({ block: 'start' });
    section?.focus?.({ preventScroll: true });
  }, [scrollToConnectionHealth]);

  if (deleteProperty.isSuccess) return <Navigate to={PROPERTIES_PATH} replace />;

  if (detail.isLoading || record.isLoading) {
    return <PropertyDetailSkeleton label={t('property.detail.loading')} />;
  }

  if (failed && loadFailed) {
    return (
      <AppShell>
        <div className="min-w-0 space-y-6">
          <PageHeader crumbs="auto" title={t('property.detail.fallbackTitle')} />
          <ErrorState testId="property-load-error" title={t('property.detail.loadError')} error={failed.error} onRetry={() => void failed.refetch()} />
        </div>
      </AppShell>
    );
  }

  if (property?.rentalMode === 'Long') return <Navigate to={longRentPropertyPath(property.id)} replace />;

  if (!property || !record.data) {
    return (
      <AppShell>
        <div className="min-w-0 space-y-6" data-testid="property-not-found">
          <PageHeader crumbs="auto" title={t('property.detail.fallbackTitle')} />
          <EmptyState
            icon={Building2}
            title={t('property.detail.notFound')}
            description={t('property.detail.notFoundDescription')}
            action={{ label: t('property.next.toProperties'), href: PROPERTIES_PATH }}
          />
        </div>
      </AppShell>
    );
  }

  const status = propertyStatus({ complianceStatus: record.data.complianceStatus, isPaused: property.isPaused });
  const canWrite = hasPermission('short-rent', 'property.write');
  const canReadBookings = hasPermission('short-rent', 'booking.read');
  const canCreateBooking = hasPermission('short-rent', 'booking.write');
  const busy = pauseProperty.isPending || activateProperty.isPending || deleteProperty.isPending;
  const publicPath =
    directBooking && org?.slug && isPropertyPublishable({ isActive: record.data.isActive, isPaused: property.isPaused, complianceStatus: record.data.complianceStatus ?? undefined })
      ? buildPropertyBookingPath(org.slug, record.data)
      : null;


  const menu: PageHeaderMenuItem[] = [
    ...(canWrite ? [{ label: t('property.list.actions.edit'), icon: Pencil, to: propertyEditPath(property.id), testId: 'property-edit' }] : []),
    ...(canCreateBooking
      ? [{ label: t('property.detail.newBooking'), icon: Plus, to: propertyNewBookingPath(property.id), testId: 'property-new-booking-menu' }]
      : []),
    ...(operations && canReadBookings
      ? [{ label: t('property.list.actions.requestService'), icon: Wrench, to: propertyServiceRequestPath(property.id), testId: 'property-request-service' }]
      : []),
    ...modeChangeItems,
    ...(canWrite && status === 'Active'
      ? [{ label: t('property.list.actions.pause'), icon: Pause, onClick: () => pauseProperty.mutate(property.id), disabled: busy, testId: 'property-pause-toggle' }]
      : []),
    ...(canWrite && status === 'Paused'
      ? [{ label: t('property.list.actions.reactivate'), icon: Power, onClick: () => activateProperty.mutate(property.id), disabled: busy, testId: 'property-pause-toggle' }]
      : []),
    ...(canWrite
      ? [
          { separator: true as const },
          { label: t('property.list.actions.delete'), icon: Trash2, danger: true, onClick: () => setDeleteOpen(true), disabled: busy, testId: 'property-delete' },
        ]
      : []),
  ];

  const tabs: TabItem<PropertyPanel>[] = [
    { value: 'info', icon: Building2, label: t('property.detail.tabs.info'), testId: 'property-tab-info' },
    { value: 'photos', icon: Images, label: t('property.detail.tabs.photos'), testId: 'property-tab-photos' },
    { value: 'activity', icon: Activity, label: t('property.detail.tabs.activity'), testId: 'property-tab-activity' },
    { value: 'ical', icon: Cable, label: otaEnabled ? t('property.detail.tabs.ota') : t('property.detail.tabs.ical'), testId: 'property-tab-ical' },
    { value: 'documents', icon: FileText, label: t('property.detail.tabs.documents'), testId: 'property-tab-documents' },
  ];

  const confirmDelete = async () => {
    try {
      await deleteProperty.mutateAsync(property.id);
    } catch {
      // Error toast already handled by the mutation
    }
  };

  return (
    <AppShell>
      <div className="min-w-0 space-y-6" data-testid="property-detail-page">
        <PageHeader
          crumbs="auto"
          title={property.name}
          status={<StatusBadge kind="property" status={status} data-testid="property-status" />}
          description={formatPropertyLocation(property)}
          secondary={menu}
          action={canConfigure ? (
            <Link
              to={propertySheetPath(property.id)}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"
              data-testid="property-configure"
            >
              <Settings2 aria-hidden="true" className="size-4" />{t('property.detail.configure')}
            </Link>
          ) : undefined}
        />

        <ScheduledChangeNotice area="short-rent" propertyId={property.id} />

        {panel === 'info' && (
          <PropertyNextStep
            property={property}
            status={status}
            canWrite={canWrite}
            canReadBookings={canReadBookings}
            onReactivate={() => activateProperty.mutate(property.id)}
            reactivating={activateProperty.isPending}
          />
        )}
        <PropertyHero property={property} />

        <Tabs label={t('property.detail.tabsLabel')} items={tabs} defaultValue="info" value={panel} selectTestId="property-tabs-select">
          {panel === 'info' && (
            <div className="space-y-6">
              <PropertyOverviewTab property={property} canWrite={canWrite} publicPath={publicPath}>
                {compliance && <ConnectionHealthPanel propertyId={property.id} timeZone={property.timezone} />}
                {crmEnabled && canWrite ? <WelcomeQrCard propertyId={property.id} propertyName={property.name} /> : null}
              </PropertyOverviewTab>
              {canConfigure ? <PropertySheetStatusCard propertyId={property.id} /> : null}
            </div>
          )}
          {panel === 'photos' && <PropertyPhotoManager propertyId={property.id} propertyName={property.name} canEdit={canWrite} />}
          {panel === 'activity' && (
            <PropertyActivityTab property={property} canReadBookings={canReadBookings} canCreateBooking={canCreateBooking} canWrite={canWrite} />
          )}
          {panel === 'ical' && (
            <div className="space-y-6">
              <IcalSettings propertyId={property.id} />
              {otaEnabled && <PropertyOtaSummary integrations={property.otaIntegrations} />}
            </div>
          )}
          {panel === 'documents' && <PropertyDocumentsTab property={property} canWrite={canWrite} onEditCin={() => setCinDialogOpen(true)} />}
        </Tabs>
      </div>

      {canWrite && <PropertyTaxRateDialog propertyId={property.id} />}

      <PropertyCinDialog
        propertyId={property.id}
        open={cinDialogOpen}
        onOpenChange={setCinDialogOpen}
        cinStatus={property.cinStatus}
        cinCode={property.cinCode}
        isSaving={updateCin.isPending}
        onSave={async (cinCode) => {
          await updateCin.mutateAsync({ propertyId: property.id, cinCode });
        }}
      />

      <ConfirmationDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('property.deleteDialog.title')}
        description={t('property.deleteDialog.description', { name: property.name })}
        confirmLabel={t('property.deleteDialog.confirm')}
        variant="destructive"
        requireText={property.name}
        consequences={[t('property.deleteDialog.consequenceHidden'), t('property.deleteDialog.consequenceBlocked')]}
        onConfirm={confirmDelete}
        isLoading={deleteProperty.isPending}
      />
    </AppShell>
  );
}
