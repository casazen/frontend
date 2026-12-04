import { useCallback, useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Circle, Loader2, MinusCircle } from 'lucide-react';
import { AssistRequestButton } from '@/features/onboarding/components/assist-request-button';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { useExistingInventoryBatch, useOtaChannelChoices, useRunExistingInventory } from '@/queries/use-existing-inventory-import';
import type { ExistingInventoryChannel } from '@/types';
import {
  channelNextAction,
  channelsReadyToRun,
  importSequence,
  isAtMapping,
  isBatchComplete,
  isBatchUpdating,
  isChannelStopped,
  isImporting,
  unknownResultItems,
  type ImportStepState,
} from './existing-inventory';
import type { ConnectWizardValues } from './inventory-scenario';
import { ChannelRowName, StepNotice } from './listing-parts';

/** At least 44 px high on every device, and a long label wraps instead of pushing the page sideways. */
const TOUCH_TARGET = 'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight';

const STATE_ICON: Readonly<Record<ImportStepState, typeof Circle>> = { done: CheckCircle2, current: Loader2, pending: Circle, attention: AlertTriangle, skipped: MinusCircle };

interface ChannelProgressProps {
  channel: ExistingInventoryChannel;
  name: string;
  logoUrl?: string | null;
  running: boolean;
  onRetry: (retryUnknown?: readonly string[]) => void;
  onResolveAccess: () => void;
  onReview: () => void;
}

/** One channel: the durable sequence of its import (an icon and a word for each step, never a color alone), its counts, and what to do when it stopped. */
function ChannelProgress({ channel, name, logoUrl, running, onRetry, onResolveAccess, onReview }: ChannelProgressProps) {
  const { t } = useTranslation();
  const sequence = importSequence(channel);
  const stopped = isChannelStopped(channel);
  const action = channelNextAction(channel);
  const unknown = unknownResultItems(channel).filter((item) => !item.roomsImported);
  const uncertain = channel.errorCode === 'd6_result_unknown' || unknown.length > 0;
  const why = channel.errorCode ? (translateErrorCode(channel.errorCode, t) ?? t('octorate.connect.existing.errors.unknown')) : null;
  const { counts } = channel;

  return (
    <li className="min-w-0 space-y-3 rounded-lg border p-4" data-testid={`existing-progress-${channel.channelCode}`} data-status={channel.status}>
      <ChannelRowName name={name} logoUrl={logoUrl} />
      <ol className="space-y-1.5" aria-label={t('octorate.connect.existing.progress.sequenceLabel', { channel: name })}>
        {sequence.map(({ id, state }) => {
          const Icon = STATE_ICON[state];
          return (
            <li key={id} className="flex items-center gap-2 text-sm" data-step={id} data-state={state}>
              <Icon aria-hidden="true" className={state === 'current' ? 'size-4 shrink-0 animate-spin motion-reduce:animate-none' : 'size-4 shrink-0'} />
              <span className="min-w-0 break-words">{t(`octorate.connect.existing.progress.steps.${id}`)}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">{t(`octorate.connect.existing.progress.state.${state}`)}</span>
            </li>
          );
        })}
      </ol>
      {counts.found > 0 ? (
        <p className="text-sm text-muted-foreground" data-testid={`existing-progress-${channel.channelCode}-counts`}>
          {t('octorate.connect.existing.progress.counts', { found: counts.found, confirmed: counts.confirmed, pending: counts.pending })}
        </p>
      ) : null}
      {action === 'access' ? (
        <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} onClick={onResolveAccess}>
          {t('octorate.connect.existing.result.resolveAccess')}
        </Button>
      ) : null}
      {!running && channel.status === 'ImportingRooms' ? (
        <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} onClick={() => onRetry()}>
          {t('octorate.connect.existing.result.retryRooms')}
        </Button>
      ) : null}

      {stopped ? (
        <div className="space-y-2" data-testid={`existing-progress-${channel.channelCode}-stopped`}>
          <p className="text-sm text-danger-foreground" role="alert">
            {why ?? t('octorate.connect.existing.errors.unknown')}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {action === 'run' && !uncertain ? (
              <Button type="button" size="sm" className={TOUCH_TARGET} disabled={running} onClick={() => onRetry()} data-testid={`existing-progress-${channel.channelCode}-retry`}>
                {t('octorate.connect.existing.progress.retry')}
              </Button>
            ) : null}
            {action === 'run' && unknown.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={TOUCH_TARGET}
                disabled={running}
                onClick={() => onRetry(unknown.map((item) => item.octorateAccommodationId))}
                data-testid={`existing-progress-${channel.channelCode}-retry-unknown`}
              >
                {t('octorate.connect.existing.progress.retryUnknown')}
              </Button>
            ) : null}
            {action === 'continue' ? (
              <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} onClick={onReview}>
                {t('octorate.connect.existing.result.review')}
              </Button>
            ) : null}
            <AssistRequestButton part="channels" context="panelChannelAccess" channelCode={channel.channelCode} />
          </div>
        </div>
      ) : null}
    </li>
  );
}

interface ExistingImportProgressStepProps {
  /** Goes on to the mapping: the listings are in and wait for the host to decide. */
  onAdvance: () => void;
  onResolveAccess: () => void;
  onReview: () => void;
}

/**
 * Step «Importazione» of the road `onOtas` (E02/F01/US03/T02, D6): CasaZen starts the import of the batch and shows, channel by channel, the
 * sequence «Annunci e camere», «Abbinamento», «Prenotazioni», «Calendario», «Collegamento completato». It reads the batch again while work
 * runs and stops on a state that waits for someone (the mapping, a channel that stopped, completion); a channel that stopped has «Riprova» and
 * the others are not affected. Completion is shown only when the server says `Completed`. It never creates or publishes anything: the only
 * calls it makes are the batch's own (`run`, and the reads).
 */
export function ExistingImportProgressStep({ onAdvance, onResolveAccess, onReview }: ExistingImportProgressStepProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<ConnectWizardValues>();
  const batchId = useWatch({ control, name: 'batchId' }) ?? null;
  const catalog = useOtaChannelChoices();
  const batch = useExistingInventoryBatch(batchId, { poll: isBatchUpdating });
  const run = useRunExistingInventory();
  const { mutate: startRun, isPending: running, isError: runFailed } = run;

  const attempted = useRef(new Set<string>());
  const trackAttempt = useCallback((id: string, codes: string[]) => {
    codes.forEach((code) => attempted.current.add(`${id}:${code}`));
  }, []);
  useEffect(() => {
    if (!batchId || batch.isError || running || runFailed) return;
    const codes = channelsReadyToRun(batch.data).map((channel) => channel.channelCode);
    if (!codes.some((code) => !attempted.current.has(`${batchId}:${code}`))) return;
    trackAttempt(batchId, codes);
    startRun({ batchId });
  }, [batchId, batch.data, batch.isError, running, runFailed, startRun, trackAttempt]);
  const ask = (retryUnknown?: readonly string[], channelCode?: string) => {
    if (!batchId) return;
    trackAttempt(batchId, channelsReadyToRun(batch.data).map((channel) => channel.channelCode));
    if (channelCode) trackAttempt(batchId, [channelCode]);
    startRun({ batchId, retryUnknown });
  };

  // Reached the mapping while this visit watched the import: the wizard goes on by itself.
  const sawWorking = useRef(false);
  const atMapping = !batch.isError && isAtMapping(batch.data);
  const importing = isImporting(batch.data) || running;
  useEffect(() => {
    if (importing) sawWorking.current = true;
    else if (atMapping && sawWorking.current) {
      sawWorking.current = false;
      onAdvance();
    }
  }, [importing, atMapping, onAdvance]);

  const choiceOf = (code: string) => catalog.choices.find((choice) => choice.code === code);

  if (!batchId) {
    return <StepNotice title={t('octorate.connect.existing.progress.noBatch.title')} text={t('octorate.connect.existing.progress.noBatch.text')} testId="existing-progress-no-batch" />;
  }

  return (
    <div className="flex flex-col gap-4" data-testid="existing-import-step">
      {batch.isPending ? (
        <div className="flex items-center gap-3 rounded-lg bg-muted p-4 text-sm" role="status" data-testid="existing-progress-loading">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('octorate.connect.existing.progress.loading')}
        </div>
      ) : null}
      {batch.isError ? (
        <Alert variant="danger" data-testid="existing-progress-load-error" action={
          <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} loading={batch.isFetching} onClick={() => void batch.refetch()}>
            {t('octorate.connect.existing.result.refresh')}
          </Button>
        }>
          {getProblemMessage(batch.error, t) ?? t('octorate.connect.existing.progress.loadFailed')}
        </Alert>
      ) : null}
      {run.isError ? (
        <div className="flex flex-col items-start gap-2" data-testid="existing-progress-run-failed">
          <Alert variant="danger" data-testid="existing-progress-run-error">
            {getProblemMessage(run.error, t) ?? t('octorate.connect.existing.errors.unknown')}
          </Alert>
          <Button type="button" size="sm" className={TOUCH_TARGET} onClick={() => ask()} data-testid="existing-progress-run-retry">
            {t('octorate.connect.existing.progress.retry')}
          </Button>
        </div>
      ) : null}

      {batch.data ? (
        <ul className="space-y-3" role="list" data-testid="existing-progress-list">
          {batch.data.channels.map((channel) => (
            <ChannelProgress
              key={channel.channelCode}
              channel={channel}
              name={choiceOf(channel.channelCode)?.name ?? channel.channelCode}
              logoUrl={choiceOf(channel.channelCode)?.logoUrl}
              running={running || batch.isError}
              onRetry={(retryUnknown) => ask(retryUnknown, channel.channelCode)}
              onResolveAccess={onResolveAccess}
              onReview={onReview}
            />
          ))}
        </ul>
      ) : null}

      {atMapping ? (
        <Alert variant="success" data-testid="existing-progress-at-mapping">
          {t('octorate.connect.existing.progress.atMapping')}
        </Alert>
      ) : null}
      {!batch.isError && isBatchComplete(batch.data) ? (
        <Alert variant="success" data-testid="existing-progress-completed" action={
          <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} onClick={onReview}>
            {t('octorate.connect.existing.result.review')}
          </Button>
        }>
          {t('octorate.connect.existing.progress.completed')}
        </Alert>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {importing ? t('octorate.connect.existing.progress.working') : ''}
      </p>
    </div>
  );
}
