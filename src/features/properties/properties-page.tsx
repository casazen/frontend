import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useCallback, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Download, Plus, SlidersVertical } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { PropertyViewSwitch } from '@/features/account/properties/property-view-switch';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { LIST_PARAM } from '@/components/shared/list-view/list-state';
import { ListView } from '@/components/shared/list-view/list-view';
import { CinDeadlineBanner } from '@/features/cin';
import { usePlanPagePath } from '@/hooks/use-billing-context';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useWorkspace } from '@/hooks/use-workspace';
import { getPlanLimitMessage, getPlanUpgradeCta } from '@/lib/i18n-labels';
import { usePlanTierLabel } from '@/hooks/use-plan-tier-label';
import { useCinCompliance } from '@/queries/use-cin';
import { useListingStatusSummary } from '@/queries/use-listing-status';
import { SHORT_PROPERTIES_OVERVIEW, useActivateProperty, useArchiveProperty, useDeleteProperty, usePauseProperty, useProperties } from '@/queries/use-properties';
import { propertiesApi } from '@/api/properties.api';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';
import { toast } from 'sonner';
import { useInterventionCounts } from '@/queries/use-service-requests';
import { INTERVENTIONS_PATH } from '@/features/service-requests/interventions/paths';
import { useCurrentUser, useEntitlement } from '@/queries/use-users';
import type { Property } from '@/types';
import { BulkCleaningDialog } from './components/bulk-cleaning-dialog';
import { ARCHIVED_CHIP, usePropertiesList } from './properties-list';
import { propertyStepLabel, readPropertyStep } from './wizard/property-setup-progress';
import { propertyWizardPath, PROPERTIES_PATH, PROPERTY_CREATE_PATH } from './properties-paths';

const UNLIMITED_PROPERTIES = 1_000_000;
const ARCHIVED_PARAM = 'archived';
const ARCHIVED_OVERVIEW = { ...SHORT_PROPERTIES_OVERVIEW, archived: true } as const;

function PlanUsageNote() {
  const { t } = useTranslation();
  const planLabel = usePlanTierLabel();
  const { data: entitlement } = useEntitlement();
  const planPath = usePlanPagePath();
  const max = entitlement?.limits?.maxProperties;
  const used = entitlement?.usage?.properties;
  if (
    !entitlement ||
    entitlement.isAgency ||
    entitlement.planTier === 'Agency' ||
    typeof max !== 'number' ||
    typeof used !== 'number'
  ) return null;

  const plan = planLabel(entitlement.planTier);
  const unlimited = max < 0 || max >= UNLIMITED_PROPERTIES;

  return (
    <p className="text-sm text-foreground/70" data-testid="properties-plan-note">
      {unlimited ? t('property.list.plan.usageUnlimited', { plan, used }) : t('property.list.plan.usage', { plan, used, max })}
      {entitlement.canAddProperty ? null : (
        <>
          {' '}
          {getPlanLimitMessage()}.
          {planPath ? (
            <>
              {' '}
              <Link to={planPath} className="font-medium text-primary underline underline-offset-4">
                {getPlanUpgradeCta()}
              </Link>
            </>
          ) : null}
        </>
      )}
    </p>
  );
}

export function PropertiesPage() {
  const { t } = useTranslation();
  const [search] = useSearchParams();
  const archiveOn = useFeatureFlags().flags.propertyGeneralDetails;
  const showArchived = archiveOn && search.get(LIST_PARAM.chip) === ARCHIVED_CHIP;
  const inUse = useProperties(SHORT_PROPERTIES_OVERVIEW, { fresh: true });
  const inArchive = useProperties(ARCHIVED_OVERVIEW, { fresh: true, enabled: archiveOn });
  const { data: properties, isLoading, isError, error, refetch } = showArchived ? inArchive : inUse;
  const rows = useMemo(() => [...(inUse.data ?? []), ...(archiveOn ? inArchive.data ?? [] : [])], [archiveOn, inUse.data, inArchive.data]);
  const restore = useArchiveProperty();
  const { data: cinCompliance } = useCinCompliance();
  const { mutate: pause, isPending: pausing } = usePauseProperty();
  const { mutate: activate, isPending: activating } = useActivateProperty();
  const deleteProperty = useDeleteProperty();
  const { hasPermission } = useWorkspace();
  const viewsScope = useListViewsScope();
  const { user, org } = useCurrentUser();
  const progress = user?.id && org?.id ? readPropertyStep({ userId: user.id, orgId: org.id }) : null;
  const inProgress = !isError && properties?.find(property => property.id === progress?.propertyId);
  const canWrite = hasPermission('short-rent', 'property.write');
  const [propertyToDelete, setPropertyToDelete] = useState<Property | null>(null);
  const routinesOn = useFeatureFlags().flags.routines;
  const [cleanersOpen, setCleanersOpen] = useState(false);
  const canSetCleaners = canWrite && routinesOn;
  // The state of each property on the channels (E02/F03/US01/T04): only where the channel manager is connected, the endpoint answers 404 otherwise.
  const channels = useCommercialModule('channels');
  const operations = useCommercialModule('operations');
  const phone = useMediaQuery(PHONE_QUERY);
  const connectorOn = useFeatureFlags().flags.octorateConnector && channels;
  const summaries = useListingStatusSummary(connectorOn);
  const channelSummaries = useMemo(
    () => (connectorOn ? new Map((summaries.data ?? []).map((summary) => [summary.propertyId, summary])) : null),
    [connectorOn, summaries.data],
  );

  const onPause = useCallback((property: Property) => pause(property.id), [pause]);
  const onActivate = useCallback((property: Property) => activate(property.id), [activate]);
  const { mutate: changeArchive } = restore;
  const archived = useMemo(
    () => (showArchived
      ? { onRestore: (property: Property) => changeArchive({ id: property.id, archived: false }, { onError: (failure) => toast.error(getProblemMessage(failure, t) ?? t('propertySheet.unarchive.failed')) }) }
      : null),
    [showArchived, changeArchive, t],
  );

  const list = usePropertiesList({
    canWrite,
    canReadBookings: hasPermission('short-rent', 'booking.read'),
    busy: pausing || activating || deleteProperty.isPending || restore.isPending,
    onPause,
    onActivate,
    onDelete: setPropertyToDelete,
    channelSummaries,
    channelsKnown: summaries.isSuccess,
    archived,
    withArchive: archiveOn,
  });

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      saveBlobAs(await propertiesApi.exportCsv(), `immobili-${todayInRome()}.csv`);
    } catch (failure) {
      toast.error(getProblemMessage(failure, t) ?? t('property.list.export.failed'));
    } finally {
      setExporting(false);
    }
  };
  const extras = canSetCleaners || archiveOn ? (
    <>
      {canSetCleaners ? (
        <Button type="button" variant="outline" onClick={() => setCleanersOpen(true)} data-testid="property-cleaning-bulk-open">
          <SlidersVertical aria-hidden="true" className="size-4 max-md:hidden" />
          {t('propertyCleaning.bulk.open')}
        </Button>
      ) : null}
      {archiveOn ? (
        <Button type="button" variant="outline" onClick={() => void exportCsv()} disabled={exporting} data-testid="properties-export">
          <Download aria-hidden="true" className="size-4" />
          {t(phone ? 'property.list.export.phone' : 'property.list.export.action')}
        </Button>
      ) : null}
    </>
  ) : null;

  const canSeeInterventions = operations && hasPermission('short-rent', 'booking.read');
  const interventions = useInterventionCounts({}, { enabled: canSeeInterventions }).data;
  const sectionCounts = {
    [PROPERTIES_PATH]: inUse.data?.length,
    [INTERVENTIONS_PATH]: interventions ? interventions.pending + interventions.active + interventions.toPay : undefined,
  };

  if (archiveOn && search.get(ARCHIVED_PARAM) === 'true') return <Navigate to={`?${LIST_PARAM.chip}=${ARCHIVED_CHIP}`} replace />;

  const confirmDelete = async () => {
    if (!propertyToDelete) return;
    try {
      await deleteProperty.mutateAsync(propertyToDelete.id);
    } catch {
      // Error toast already handled by the mutation
    }
  };

  return (
    <div className="min-w-0 space-y-6 max-md:space-y-2.5" data-testid="properties-page">
      <PageHeader
        title={t('property.page.title')}
        crumbs="auto"
        sectionCounts={sectionCounts}
        action={!phone && extras ? extras : undefined}
        primary={canWrite ? { label: t('property.page.addButton'), icon: Plus, to: PROPERTY_CREATE_PATH, testId: 'property-add' } : undefined}
      />

      <PropertyViewSwitch current="list" />

      {cinCompliance?.summary ? <CinDeadlineBanner summary={cinCompliance.summary} /> : null}

      {canWrite && progress && inProgress ? (
        <section aria-labelledby="property-resume-title" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div className="min-w-0">
            <h2 id="property-resume-title" className="break-words font-semibold">{t('propertySetup.resume.listTitle', { name: inProgress.name })}</h2>
            <p className="text-sm text-muted-foreground">{t('propertySetup.resume.lastStep', { step: t(propertyStepLabel(progress.step)) })}</p>
          </div>
          <Button asChild variant="outline" className="min-h-11" data-testid="property-setup-resume">
            <Link to={propertyWizardPath(inProgress.id, progress.step)}>{t('propertySetup.resume.action')} <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </section>
      ) : null}

      <ListView
        list={list}
        rows={rows}
        isLoading={isLoading}
        isError={isError && !properties}
        error={error}
        errorTitle={t('property.page.errorLoad')}
        onRetry={() => void refetch()}
        viewsScope={viewsScope}
        testId="properties-list"
      />

      {phone && extras ? <div className="grid gap-2">{extras}</div> : null}

      <PlanUsageNote />

      {canSetCleaners ? <BulkCleaningDialog open={cleanersOpen} onOpenChange={setCleanersOpen} /> : null}

      <ConfirmationDialog
        open={propertyToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPropertyToDelete(null);
        }}
        title={t('property.deleteDialog.title')}
        description={t('property.deleteDialog.description', { name: propertyToDelete?.name ?? '' })}
        confirmLabel={t('property.deleteDialog.confirm')}
        variant="destructive"
        requireText={propertyToDelete?.name ?? ''}
        consequences={[t('property.deleteDialog.consequenceHidden'), t('property.deleteDialog.consequenceBlocked')]}
        onConfirm={confirmDelete}
        isLoading={deleteProperty.isPending}
      />
    </div>
  );
}
