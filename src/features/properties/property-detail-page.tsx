import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useEffect, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Archive, Building2, Copy, Pause, Pencil, Plus, Power, Trash2, Wrench } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { OverviewCard } from '@/components/shared/overview-card';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, type TabItem } from '@/components/ui/tabs';
import { CONNECTION_HEALTH_SECTION } from '@/features/compliance/lib/connection-health-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { ArchivePropertyDialog, DuplicatePropertyDialog } from '@/features/settings-center/property-sheet/property-sheet-actions';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { getHttpStatus } from '@/lib/api-errors';
import { buildPropertyBookingPath, isPropertyPublishable } from '@/lib/booking-url';
import { isValidCin, requiresItalianCin } from '@/lib/cin-format';
import { displayableMediaUrls } from '@/lib/media-url';
import { propertyStatus } from '@/lib/status-dictionary';
import { formatDate } from '@/lib/utils';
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
import { MultiChannelStatus } from './components/multi-channel-status';
import { PropertyHeaderActions, PropertyHeaderFacts, PropertyTitleAside } from './components/property-header';
import { PropertyNextStep } from './components/property-next-step';
import { PropertyOtaSummary } from './components/property-ota-summary';
import { PropertyOverviewTab } from './components/property-overview-tab';
import { PropertyPhotoManager } from './components/property-photo-manager';
import { PRICING_SECTION_ID, propertyPanelOf, type PropertyPanel } from './lib/property-sheet';
import { longRentPropertyPath } from './long-rent/paths';
import { ScheduledChangeNotice } from './mode/components/scheduled-change-notice';
import { useModeChangeMenuItems } from './mode/use-mode-entry';
import { PROPERTIES_PATH, propertyEditPath, propertyNewBookingPath, propertyServiceRequestPath } from './properties-paths';

function PropertyDetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="property-detail-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-11 w-full max-w-2xl rounded-lg motion-reduce:animate-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          <Skeleton className="h-4 w-11/12 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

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
  const [recordDialog, setRecordDialog] = useState<'duplicate' | 'archive' | null>(null);
  // Read again whenever the page opens: the activation, the CIN or the pause change on other pages, where these are not watched.
  const detail = usePropertyDetail(id, { fresh: true });
  const record = useProperty(id, { fresh: true });
  const { org } = useCurrentUser();
  const operations = useCommercialModule('operations');
  const directBooking = useCommercialModule('direct-booking');
  const channels = useCommercialModule('channels');
  const updateCin = useUpdatePropertyCin();
  const pauseProperty = usePauseProperty();
  const activateProperty = useActivateProperty();
  const deleteProperty = useDeleteProperty();
  const { otaPartnerApi: otaEnabled, crmMarketing: crmEnabled, unifiedNavigation, propertyGeneralDetails, octorateConnector } = useFeatureFlags().flags;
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
  const archivedAt = propertyGeneralDetails === true ? record.data.archivedAt : null;
  const archived = Boolean(archivedAt);
  const canArchive = propertyGeneralDetails === true && canWrite;
  const editCin = canWrite && !archived ? () => setCinDialogOpen(true) : undefined;
  const publicPath =
    !archived && directBooking && org?.slug && isPropertyPublishable({ isActive: record.data.isActive, isPaused: property.isPaused, complianceStatus: record.data.complianceStatus ?? undefined })
      ? buildPropertyBookingPath(org.slug, record.data)
      : null;

  const remove: PageHeaderMenuItem[] = canWrite
    ? [{ label: t('property.list.actions.delete'), icon: Trash2, danger: true, onClick: () => setDeleteOpen(true), disabled: busy, testId: 'property-delete' }]
    : [];
  const duplicate: PageHeaderMenuItem[] = canArchive
    ? [{ label: t('propertySheet.actions.duplicate'), icon: Copy, onClick: () => setRecordDialog('duplicate'), testId: 'property-duplicate' }]
    : [];
  const menu: PageHeaderMenuItem[] = archived
    ? [...duplicate, ...remove]
    : [
        ...(canWrite ? [{ label: t('property.list.actions.edit'), icon: Pencil, to: propertyEditPath(property.id), testId: 'property-edit' }] : []),
        ...(canCreateBooking
          ? [{ label: t('property.detail.newBooking'), icon: Plus, to: propertyNewBookingPath(property.id), testId: 'property-new-booking-menu' }]
          : []),
        ...(operations && canReadBookings
          ? [{ label: t('property.list.actions.requestService'), icon: Wrench, to: propertyServiceRequestPath(property.id), testId: 'property-request-service' }]
          : []),
        ...duplicate,
        ...modeChangeItems,
        ...(canWrite && status === 'Active'
          ? [{ label: t('property.list.actions.pause'), icon: Pause, onClick: () => pauseProperty.mutate(property.id), disabled: busy, testId: 'property-pause-toggle' }]
          : []),
        ...(canWrite && status === 'Paused'
          ? [{ label: t('property.list.actions.reactivate'), icon: Power, onClick: () => activateProperty.mutate(property.id), disabled: busy, testId: 'property-pause-toggle' }]
          : []),
        ...(canArchive
          ? [{ label: t('propertySheet.actions.archive'), icon: Archive, onClick: () => setRecordDialog('archive'), testId: 'property-archive' }]
          : []),
        ...(remove.length > 0 ? [{ separator: true as const }, ...remove] : []),
      ];

  const photoCount = displayableMediaUrls(property.photoUrls).length;
  const tabs: TabItem<PropertyPanel>[] = [
    { value: 'info', label: t('property.detail.tabs.info'), testId: 'property-tab-info' },
    { value: 'photos', label: t('property.detail.tabs.photos'), count: photoCount, countLabel: t('property.detail.tabs.photoCount', { count: photoCount }), testId: 'property-tab-photos' },
    { value: 'activity', label: t('property.detail.tabs.activity'), testId: 'property-tab-activity' },
    { value: 'ical', label: otaEnabled ? t('property.detail.tabs.ota') : t('property.detail.tabs.ical'), testId: 'property-tab-ical' },
    { value: 'documents', label: t('property.detail.tabs.documents'), testId: 'property-tab-documents' },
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
      <div className="min-w-0 space-y-6 max-md:space-y-2.5" data-testid="property-detail-page">
        <PageHeader
          crumbs="auto"
          title={property.name}
          titleAside={<PropertyTitleAside property={property} record={record.data} status={status} archived={archived} published={publicPath !== null} onEditCin={editCin} />}
          description={<PropertyHeaderFacts property={property} record={record.data} onEditCin={editCin} />}
          secondary={menu}
          action={
            <PropertyHeaderActions
              propertyId={property.id}
              publicPath={publicPath}
              canOpenPlanner={canReadBookings}
              canConfigure={canConfigure}
              onRestore={archived && canArchive ? () => setRecordDialog('archive') : undefined}
            />
          }
        />

        <ScheduledChangeNotice area="short-rent" propertyId={property.id} />
        {archivedAt ? (
          <Alert icon={Archive} className="items-center px-3.5 py-2.5 md:bg-muted md:ring-border md:[&_svg]:text-foreground" data-testid="property-archived-notice">
            <strong className="font-semibold">{t('property.detail.archivedOn', { date: formatDate(archivedAt) })}</strong> {t('property.detail.archivedNotice')}
          </Alert>
        ) : null}

        <Tabs label={t('property.detail.tabsLabel')} items={tabs} defaultValue="info" value={panel} selectTestId="property-tabs-select" selectLabel={t('property.detail.sheetStatus.section')}>
          {panel === 'info' && (
            <PropertyOverviewTab
              property={property}
              canWrite={canWrite}
              canReadBookings={canReadBookings}
              canCreateBooking={canCreateBooking && !archived}
              canConfigure={canConfigure}
              welcomeQr={crmEnabled === true && canWrite}
              openPricing={tabParam === 'pricing'}
              nextStep={
                archived ? null : (
                  <PropertyNextStep
                    property={property}
                    status={status}
                    canWrite={canWrite}
                    canReadBookings={canReadBookings}
                    onReactivate={() => activateProperty.mutate(property.id)}
                    onEditCin={() => setCinDialogOpen(true)}
                    reactivating={activateProperty.isPending}
                  />
                )
              }
            />
          )}
          {panel === 'photos' && <PropertyPhotoManager propertyId={property.id} propertyName={property.name} canEdit={canWrite} />}
          {panel === 'activity' && (
            <PropertyActivityTab property={property} canReadBookings={canReadBookings} canCreateBooking={canCreateBooking} canWrite={canWrite} />
          )}
          {panel === 'ical' && (
            <div className="space-y-6">
              <IcalSettings propertyId={property.id} />
              {channels && octorateConnector ? (
                <OverviewCard title={t('property.detail.sections.channels')} data-testid="property-channels">
                  <MultiChannelStatus propertyId={property.id} canWrite={canWrite} cinValid={!requiresItalianCin(property.country) || isValidCin(property.cinCode)} />
                </OverviewCard>
              ) : null}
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

      {recordDialog === 'duplicate' ? <DuplicatePropertyDialog property={record.data} onClose={() => setRecordDialog(null)} /> : null}
      <ArchivePropertyDialog property={record.data} open={recordDialog === 'archive'} onClose={() => setRecordDialog(null)} />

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
