import { useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AssistRequestButton } from '@/features/onboarding/components/assist-request-button';
import { PROPERTY_CREATE_PATH } from '@/features/properties/properties-paths';
import { getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useContinueExistingInventory, useExistingInventoryBatch, useOtaChannelChoices, useRunExistingInventory } from '@/queries/use-existing-inventory-import';
import { canSubmitImportMapping, channelNextAction, isBatchComplete, isBatchUpdating, isChannelStopped, unknownResultItems } from './existing-inventory';

/** At least 44 px high on every device, and a long label wraps instead of pushing the page sideways. */
const TOUCH_TARGET = 'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight';

interface ExistingImportResultProps {
  batchId: string;
  submitting?: boolean;
  onResolveAccess?: () => void;
  onResolveMapping?: () => void;
  onCanSubmit?: (batchId: string, value: boolean) => void;
}

/**
 * The result of the import of the listings that already exist on OTAs, channel by channel (E02/F01/US03/T02, D6): how many are linked, how many
 * were left for later, how many failed, and the channel's own state. It says «importati» and «collegati», never «creati» or «pubblicati»: nothing
 * is created or published on the road of the existing listings. A channel that stopped says why and can be asked again; the other channels, and
 * what they already did, are not touched. Whether reviews, ranking and history are kept depends on the migration the OTA itself makes: CasaZen
 * does not promise it.
 */
export function ExistingImportResult({ batchId, submitting = false, onResolveAccess, onResolveMapping, onCanSubmit }: ExistingImportResultProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const batch = useExistingInventoryBatch(batchId, { poll: isBatchUpdating });
  const catalog = useOtaChannelChoices();
  const run = useRunExistingInventory();
  const next = useContinueExistingInventory();

  const complete = isBatchComplete(batch.data);
  const busy = submitting || run.isPending || next.isPending;
  const canSubmit = !batch.isError && !busy && canSubmitImportMapping(batch.data);
  const mappingPending = batch.data?.channels.some((channel) => channel.roomsImportedAt && channel.counts.pending > 0) ?? false;
  useEffect(() => {
    onCanSubmit?.(batchId, canSubmit);
  }, [batchId, canSubmit, onCanSubmit]);
  const progressTitle = complete
    ? 'completedTitle'
    : isBatchUpdating(batch.data) ? 'workingTitle' : 'attentionTitle';
  const updated = batch.data?.updatedAt ? formatRomeDateTime(batch.data.updatedAt, i18n.language) : '';
  const nameOf = (code: string) => catalog.choices.find((choice) => choice.code === code)?.name ?? code;
  const refresh = (
    <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} loading={batch.isFetching} disabled={busy} onClick={() => void batch.refetch()}>
      {t('octorate.connect.existing.result.refresh')}
    </Button>
  );

  return (
    <section aria-labelledby={titleId} className="space-y-3 text-left" data-testid="existing-import-result">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={titleId} className="text-base font-semibold">
            {t('octorate.connect.existing.result.title')}
          </h3>
          {updated ? <p className="text-sm text-muted-foreground">{t('octorate.connect.existing.result.updatedAt', { date: updated })}</p> : null}
        </div>
        {refresh}
      </div>
      {batch.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{t('octorate.connect.existing.progress.loading')}</p>
      ) : null}
      {batch.isError ? (
        <Alert variant="warning" title={t('octorate.connect.existing.result.statusUnavailable')}>
          {getProblemMessage(batch.error, t) ?? t('octorate.connect.existing.progress.loadFailed')}
        </Alert>
      ) : batch.data ? (
        <Alert variant={complete ? 'success' : isBatchUpdating(batch.data) ? 'info' : 'warning'}>
          {t(`octorate.connect.existing.result.${progressTitle}`)}
        </Alert>
      ) : null}
      {batch.data ? <ul className="space-y-2" role="list">
        {batch.data.channels.map((channel) => {
          const stopped = isChannelStopped(channel);
          const action = channelNextAction(channel);
          const mutation = action === 'run' ? run : next;
          const resolve = action === 'access' ? onResolveAccess : action === 'mapping' ? onResolveMapping : undefined;
          const unknown = unknownResultItems(channel).filter((item) => item.roomsImported === (action === 'continue'));
          const hasUnknown = channel.errorCode === 'd6_result_unknown' || unknown.length > 0;
          const canRetry = (action === 'run' || (action === 'continue' && !mappingPending)) && (!hasUnknown || unknown.length > 0);
          const why = channel.errorCode ? (translateErrorCode(channel.errorCode, t) ?? t('octorate.connect.existing.errors.unknown')) : null;
          const connected = channel.status === 'Completed' && channel.counts.connected > 0;
          return (
            <li key={channel.channelCode} className="min-w-0 space-y-2 rounded-md border p-3 text-sm" data-testid={`existing-result-${channel.channelCode}`} data-status={channel.status}>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <p className="break-words font-medium">{nameOf(channel.channelCode)}</p>
                <Badge variant={connected ? 'success' : channel.status === 'Completed' ? 'secondary' : stopped ? 'warning' : 'outline'}>
                  {channel.status === 'Completed' && !connected
                    ? t('octorate.connect.existing.result.completedWithoutLinks')
                    : t(`octorate.connect.existing.result.status.${channel.status}`, { defaultValue: t('octorate.connect.existing.result.statusUnknown') })}
                </Badge>
              </div>
              <p className="text-muted-foreground" data-testid={`existing-result-${channel.channelCode}-counts`}>
                {t('octorate.connect.existing.result.counts', {
                  connected: channel.counts.connected,
                  leftForLater: channel.counts.leftForLater,
                  failed: channel.counts.failed,
                })}
              </p>
              {stopped ? <p className="text-warning-foreground">{why ?? t('octorate.connect.existing.errors.unknown')}</p> : null}
              {!batch.isError && (resolve || canRetry || stopped) ? (
                <div className="flex flex-wrap gap-2">
                  {resolve ? (
                    <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} disabled={busy} onClick={resolve}>
                      {t(action === 'access' ? 'octorate.connect.existing.result.resolveAccess' : 'octorate.connect.existing.result.resolveMapping')}
                    </Button>
                  ) : null}
                  {canRetry ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className={TOUCH_TARGET}
                      disabled={busy}
                      onClick={() => {
                        run.reset();
                        next.reset();
                        mutation.mutate({ batchId, retryUnknown: hasUnknown ? unknown.map((item) => item.octorateAccommodationId) : undefined });
                      }}
                      data-testid={`existing-result-${channel.channelCode}-retry`}
                    >
                      {t(hasUnknown ? 'octorate.connect.existing.progress.retryUnknown' : action === 'run' ? 'octorate.connect.existing.result.retryRooms' : 'octorate.connect.existing.result.retrySync')}
                    </Button>
                  ) : null}
                  {stopped ? <AssistRequestButton part="channels" context="panelChannelAccess" channelCode={channel.channelCode} /> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul> : null}
      {busy ? <p role="status" className="text-sm text-muted-foreground">{t('octorate.connect.existing.progress.working')}</p> : null}
      {run.isError || next.isError ? (
        <Alert variant="danger">{getProblemMessage(run.error ?? next.error, t) ?? t('octorate.connect.existing.errors.unknown')}</Alert>
      ) : null}
      <p className="text-sm text-muted-foreground" data-testid="existing-result-migration-note">
        {t('octorate.connect.existing.result.migrationNote')}
      </p>
    </section>
  );
}

/**
 * The properties of a mixed portfolio that are new: CasaZen creates their listings only when the host says so, in the listing wizard, never as
 * part of the import of the others.
 */
export function NewListingsCard() {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-2 rounded-lg bg-muted p-4 text-left" data-testid="new-listings-card">
      <h3 id={titleId} className="text-base font-semibold">
        {t('octorate.connect.existing.new.title')}
      </h3>
      <p className="text-sm">{t('octorate.connect.existing.new.text')}</p>
      <Button asChild size="sm" className={TOUCH_TARGET}>
        <Link to={PROPERTY_CREATE_PATH} data-testid="new-listings-link">
          {t('octorate.connect.existing.new.action')}
        </Link>
      </Button>
    </section>
  );
}
