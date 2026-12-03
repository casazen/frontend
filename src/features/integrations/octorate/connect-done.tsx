import { useEffect } from 'react';
import { inventoryPlanPart, usePlanReturn, withPlanPart } from '@/features/onboarding/plan-return';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarSync, ClipboardCheck, Clock, ShieldCheck } from 'lucide-react';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { WizardDone } from '@/components/shared/wizard/wizard-done';
import { Button } from '@/components/ui/button';
import { PROPERTIES_PATH } from '@/features/properties/properties-paths';
import { readMarketplaceReturnTo } from '@/features/marketplace/lib/return-to';
import { useOctorateConnection } from '@/queries/use-octorate-connection';
import { useExistingInventoryBatch } from '@/queries/use-existing-inventory-import';
import { useFoundListings } from '@/queries/use-octorate-mapping';
import { ConnectResult } from './connect-summary-step';
import { ExistingImportResult } from './existing-import-result';
import { isBatchComplete, isBatchUpdating } from './existing-inventory';
import { resultRows, type ListingOutcome } from './mapping-model';
import { OCTORATE_CONNECT_PATH } from './octorate-callback';
import { StructureFirstStep } from './structure-first-step';
import type { MixedGroup } from './inventory-scenario';

/** The home of the area. */
const HOME_PATH = '/app/short-rent';

interface ConnectDoneProps {
  /** What this visit did, listing by listing. `null` when the address is opened again (a reload): the server then says where each listing stands. */
  outcomes: readonly ListingOutcome[] | null;
  /** The wizard has just finished. Not the case when the address is opened again (a reload): then nothing proves that the connection works. */
  fresh: boolean;
  /** The import of the listings that already exist on OTAs, when this wizard started one: its result is shown channel by channel. */
  batchId?: string | null;
  structureGroups?: readonly MixedGroup[];
  targetPropertyId?: string | null;
}

/**
 * "What happens now" at the end of the wizard (E02/F01/US02/T05, NF-05): the result for each listing (linked, imported, left for later,
 * excluded), what happens to the iCal calendars the host already has on the channels, and one suggested next step: check the listings
 * that were imported. It says only what is true today: CasaZen can read the account, and nothing on the listings changes without the
 * host's confirmation.
 *
 * Opened again on its address, it asks the server first: a connection that is not there sends the host back to the beginning, and the
 * rows say where each listing stands now (what only the visit that did it knew, such as which listing was imported, is not repeated).
 */
export function ConnectDone({ outcomes, fresh, batchId = null, structureGroups, targetPropertyId }: ConnectDoneProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const planReturn = usePlanReturn();
  const returnTo = readMarketplaceReturnTo(params.toString());
  const savedBatchId = params.get('importBatch');
  const resultBatchId = fresh ? batchId : savedBatchId ?? batchId;
  const connection = useOctorateConnection({ enabled: !fresh });
  const connected = fresh || connection.data?.status === 'Connected';
  const listings = useFoundListings({ enabled: connected });
  const batch = useExistingInventoryBatch(resultBatchId, { enabled: connected, poll: isBatchUpdating });

  // The wizard clears its draft once complete. The result address must still identify the import after a reload.
  useEffect(() => {
    if (!fresh || batchId === savedBatchId) return;
    setParams((previous) => {
      const current = new URLSearchParams(previous);
      if (batchId) current.set('importBatch', batchId);
      else current.delete('importBatch');
      return current;
    }, { replace: true });
  }, [batchId, fresh, savedBatchId, setParams]);

  if (!fresh) {
    if (connection.isPending) return <LoadingScreen message={t('octorate.connect.consent.checking')} className="h-auto flex-1" />;
    if (connection.data?.status !== 'Connected') return <Navigate to={withPlanPart(OCTORATE_CONNECT_PATH, inventoryPlanPart(params))} replace />;
  }
  if (resultBatchId && batch.isPending) return <LoadingScreen message={t('octorate.connect.existing.progress.loading')} className="h-auto flex-1" />;
  if (resultBatchId && (batch.isError || !isBatchComplete(batch.data))) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-4">
        <ExistingImportResult batchId={resultBatchId} readOnly />
        <Button asChild variant="outline"><Link to={withPlanPart(OCTORATE_CONNECT_PATH, inventoryPlanPart(params))}>{t('octorate.connect.existing.result.returnToWizard')}</Link></Button>
      </div>
    );
  }
  if (listings.isPending) return <LoadingScreen message={t('octorate.connect.done.loading')} className="h-auto flex-1" />;

  const rows = listings.isSuccess ? resultRows(listings.data.filter((listing) =>
    !targetPropertyId || listing.proposedProperty?.id === targetPropertyId,
  ), outcomes) : [];
  const kinds = new Set(rows.map((row) => row.kind));

  return (
    <WizardDone
      title={t(resultBatchId ? 'octorate.connect.existing.result.doneTitle' : 'octorate.connect.done.title')}
      whatNext={[
        { text: t('octorate.connect.done.reads'), icon: CalendarSync },
        { text: t('octorate.connect.done.confirm'), icon: ShieldCheck },
        ...(kinds.has('imported') ? [{ text: t('octorate.connect.done.imported'), icon: ClipboardCheck }] : []),
        ...(kinds.has('later') ? [{ text: t('octorate.connect.done.later'), icon: Clock }] : []),
      ]}
      primary={{ label: t('octorate.connect.done.checkImported'), to: PROPERTIES_PATH }}
      secondary={{
        label: t(returnTo ? 'octorate.connect.structure.returnToActivation' : planReturn ? 'onboardingPlan.launch.backToPlan' : 'octorate.connect.done.toHome'),
        to: returnTo ?? planReturn ?? HOME_PATH,
      }}
    >
      {resultBatchId ? <ExistingImportResult batchId={resultBatchId} readOnly /> : null}
      {listings.isSuccess ? <ConnectResult rows={rows} /> : null}
      {structureGroups?.length ? (
        <StructureFirstStep
          propertyIds={structureGroups.flatMap((group) => group.propertyIds)}
          allowCreate={structureGroups.some((group) => group.propertyIds.length === 0)}
        />
      ) : null}
    </WizardDone>
  );
}
