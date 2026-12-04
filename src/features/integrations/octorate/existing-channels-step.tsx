import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { AssistRequestButton } from '@/features/onboarding/components/assist-request-button';
import { useExternalHandoff } from '@/features/onboarding/use-external-handoff';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import {
  useConfirmChannelAccess,
  useConnectChannel,
  useExistingInventoryBatch,
  useOtaChannelChoices,
  useStartChannelAccess,
} from '@/queries/use-existing-inventory-import';
import { useFoundListings } from '@/queries/use-octorate-mapping';
import type { ExistingInventoryBatch, ExistingInventoryChannel, OctorateListing } from '@/types';
import { channelRowMode, checkPortalIds, connectableStructures, portalGuide, type PortalIds } from './channel-connect-model';
import { ChannelIdFields, ChannelLastStep } from './channel-connect-parts';
import { channelAccessView, isAccessGiven, isWaitingForAccess, type ChannelAccessView } from './existing-inventory';
import { ChannelRowName, StepProblem } from './listing-parts';

/** At least 44 px high on every device, and a long label wraps instead of pushing the page sideways. */
const TOUCH_TARGET = 'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight';

/** No id of a structure is wrong yet: the fields say nothing until the host presses «Collega». */
const NO_INVALID_IDS: ReadonlySet<string> = new Set();

const VIEW_BADGE: Readonly<Record<ChannelAccessView, 'secondary' | 'warning' | 'success' | 'destructive' | 'outline'>> = {
  notStarted: 'outline',
  waiting: 'secondary',
  verifying: 'secondary',
  connected: 'success',
  needsConfirmation: 'warning',
  error: 'destructive',
};

interface ChannelRowProps {
  code: string;
  name: string;
  logoUrl?: string | null;
  channel: ExistingInventoryChannel | undefined;
  /** The batch is read again: the explicit trigger of a check of the access (the window closed, the tab came back). */
  onCheck: () => void;
  batchId: string;
  /** The portal needs only the id of each structure on it (the catalog says so): the host writes them here and approves the channel manager on the portal. */
  connectByPropertyId: boolean;
  /** The structures the channel manager holds, to ask the id of each one; `reading` while they are being read. */
  structures: { items: readonly OctorateListing[]; reading: boolean };
}

/**
 * One channel of the list: its state in the words of the wizard and what it asks of the host.
 *
 * - A portal that needs only the id of each structure on it (`connectByPropertyId`) asks for those ids here: «Collega» gives them to the channel manager
 *   and the last step is the approval on the portal's own site, which CasaZen sees by itself. With no structure to ask for, it goes through the panel.
 * - Any other portal has the button that opens the panel of the channel manager (the access is given there, never in CasaZen) and, under it, exactly what
 *   to do there. The panel opens in a secondary window while this step stays on screen; the step and the point to come back to are stored before it opens.
 *
 * Both have the confirmation that is offered only after a check that could not tell, and «Fallo per me».
 */
function ChannelRow({ code, name, logoUrl, channel, onCheck, batchId, connectByPropertyId, structures }: ChannelRowProps) {
  const { t } = useTranslation();
  const startAccess = useStartChannelAccess();
  const confirmAccess = useConfirmChannelAccess();
  const connectChannel = useConnectChannel();
  const view = channel ? channelAccessView(channel) : 'notStarted';

  // The ids of the structures are written in the row, not in the values of the wizard: they are not kept in its draft.
  const [ids, setIds] = useState<PortalIds>({});
  const [asked, setAsked] = useState(false);
  const [sending, setSending] = useState(false);
  const check = checkPortalIds(structures.items, ids);
  const mode = channelRowMode({
    byId: connectByPropertyId,
    view,
    idsSent: connectChannel.isSuccess || (channel?.connectedAccommodationIds?.length ?? 0) > 0,
    reading: structures.reading,
    structures: structures.items.length,
  });

  const handoff = useExternalHandoff({
    start: async () => {
      const started = await startAccess.mutateAsync({ batchId, channelCode: code });
      return { handoffMode: started.handoffMode, panelUrl: started.panelUrl, alreadyComplete: started.alreadyComplete };
    },
    onTrigger: onCheck,
    // Also while the answer is «Da confermare»: the checks can run out while the person is still on the panel, and what tells that they are back (the tab
    // coming to the front, the window closing) is what lets the question «Hai completato...?» appear.
    watching: view === 'waiting' || view === 'verifying' || view === 'needsConfirmation',
  });

  const problem = handoff.error ? (getProblemMessage(handoff.error, t) ?? t('octorate.connect.existing.channels.openFailed')) : null;
  const confirmProblem = confirmAccess.isError ? (getProblemMessage(confirmAccess.error, t) ?? t('octorate.connect.existing.channels.confirmFailed')) : null;
  // A channel that stopped says why in the words of the app, the others are not affected.
  const stopped = channel?.errorCode ? (translateErrorCode(channel.errorCode, t) ?? t('octorate.connect.existing.errors.unknown')) : null;
  const askConfirmation = view === 'needsConfirmation' && (handoff.ended || !handoff.launched);

  // The refusal of the server (a 422 with its code) is said under the fields; anything else it could not do has the generic words.
  const connectProblem = connectChannel.isError ? (getProblemMessage(connectChannel.error, t) ?? t('octorate.connect.existing.channels.byId.failed')) : null;
  const needsOneId = asked && check.accommodations.length === 0;

  const changeId = (accommodationId: string, value: string) => {
    setIds((current) => ({ ...current, [accommodationId]: value }));
    // What the server refused was about what was written before.
    if (connectChannel.isError) connectChannel.reset();
  };

  /** «Collega»: the ids written (only the structures that have one) go to the channel manager, in a batch that has this channel. */
  const send = async () => {
    if (sending) return;
    setAsked(true);
    if (check.accommodations.length === 0 || check.invalid.length > 0) return;
    setSending(true);
    try {
      await connectChannel.mutateAsync({ batchId, channelCode: code, accommodations: check.accommodations });
    } catch {
      // The server error appears below the fields.
    } finally {
      setSending(false);
    }
  };

  return (
    <li className="min-w-0 space-y-3 rounded-lg border p-4" data-testid={`existing-channel-${code}`} data-state={view}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <ChannelRowName name={name} logoUrl={logoUrl} />
        <Badge variant={VIEW_BADGE[view]} className="whitespace-nowrap" data-testid={`existing-channel-${code}-state`}>
          {t(`octorate.connect.existing.channels.state.${channel?.accessState === 'Confirmed' ? 'confirmed' : view}`)}
        </Badge>
      </div>

      {view === 'connected' ? null : (
        <>
          {mode === 'ids' ? (
            <>
              <ChannelIdFields
                code={code}
                name={name}
                structures={structures.items}
                ids={ids}
                invalid={asked ? new Set(check.invalid) : NO_INVALID_IDS}
                onChange={changeId}
                onEnter={() => void send()}
              />
              {needsOneId ? (
                <p className="text-sm text-danger-foreground" role="alert" data-testid={`existing-channel-${code}-need-one`}>
                  {t('octorate.connect.existing.channels.byId.needOne')}
                </p>
              ) : null}
              {connectProblem ? (
                <p className="text-sm text-danger-foreground" role="alert" data-testid={`existing-channel-${code}-connect-problem`}>
                  {connectProblem}
                </p>
              ) : null}
            </>
          ) : null}
          {mode === 'lastStep' ? <ChannelLastStep code={code} name={name} /> : null}
          {mode === 'reading' ? (
            <p className="text-sm text-muted-foreground" role="status" data-testid={`existing-channel-${code}-reading`}>
              {t('octorate.connect.existing.channels.byId.reading')}
            </p>
          ) : null}
          {/* A portal that is connected by id and has no structure to ask the id of: the panel is the way, and the row says why. */}
          {mode === 'panel' && connectByPropertyId && (view === 'notStarted' || view === 'error') ? (
            <p className="text-sm text-muted-foreground" data-testid={`existing-channel-${code}-no-structures`}>
              {t('octorate.connect.existing.channels.byId.noStructures')}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 empty:hidden sm:flex-row sm:flex-wrap">
            {mode === 'ids' ? (
              <Button type="button" className={TOUCH_TARGET} loading={sending} onClick={() => void send()} data-testid={`existing-channel-${code}-connect`}>
                {t('octorate.connect.existing.channels.byId.action')}
              </Button>
            ) : null}
            {mode === 'panel' ? (
              <Button
                type="button"
                variant={view === 'notStarted' || view === 'error' ? 'default' : 'outline'}
                className={TOUCH_TARGET}
                loading={handoff.starting}
                onClick={() => void handoff.open()}
                iconRight={<ExternalLink />}
                data-testid={`existing-channel-${code}-open`}
              >
                {t(view === 'notStarted' ? 'octorate.connect.existing.channels.connect' : 'octorate.connect.existing.channels.reopen')}
              </Button>
            ) : null}
            <AssistRequestButton part="channels" context="panelChannelAccess" channelCode={code} />
          </div>

          {/* Under the button of the panel: exactly what to do there, for this portal. */}
          {mode === 'panel' ? (
            <p className="break-words text-sm text-muted-foreground" data-testid={`existing-channel-${code}-hint`}>
              {t(portalGuide(code).panelHintKey, { name })}
            </p>
          ) : null}
        </>
      )}

      {handoff.blocked ? (
        <Alert variant="warning" data-testid={`existing-channel-${code}-blocked`}>
          {t('octorate.connect.existing.channels.blocked')}
        </Alert>
      ) : null}
      {mode === 'panel' && (view === 'waiting' || view === 'verifying') ? (
        <p className="text-sm text-muted-foreground" role="status" data-testid={`existing-channel-${code}-waiting`}>
          {t('octorate.connect.existing.channels.waiting')}
        </p>
      ) : null}

      {askConfirmation ? (
        <div className="space-y-2 rounded-md bg-muted p-3 text-sm" data-testid={`existing-channel-${code}-confirm-box`}>
          <p className="font-medium">{t('octorate.connect.existing.channels.confirmQuestion')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              size="sm"
              className={TOUCH_TARGET}
              loading={confirmAccess.isPending}
              onClick={() => confirmAccess.mutate({ batchId, channelCode: code })}
              data-testid={`existing-channel-${code}-confirm`}
            >
              {t('octorate.connect.existing.channels.confirmYes')}
            </Button>
            <Button type="button" size="sm" variant="outline" className={TOUCH_TARGET} onClick={() => void handoff.open()} data-testid={`existing-channel-${code}-no`}>
              {t('octorate.connect.existing.channels.confirmNo')}
            </Button>
          </div>
        </div>
      ) : null}

      {view === 'error' ? (
        <p className="text-sm text-danger-foreground" role="alert" data-testid={`existing-channel-${code}-error`}>
          {stopped ?? (mode === 'ids' ? t('octorate.connect.existing.channels.byId.notValid') : t('octorate.connect.existing.channels.notValid'))}
        </p>
      ) : null}
      {problem ? (
        <p className="text-sm text-danger-foreground" role="alert" data-testid={`existing-channel-${code}-problem`}>
          {problem}
        </p>
      ) : null}
      {confirmProblem ? (
        <p className="text-sm text-danger-foreground" role="alert" data-testid={`existing-channel-${code}-confirm-problem`}>
          {confirmProblem}
        </p>
      ) : null}
    </li>
  );
}

interface ExistingChannelsStepProps {
  batch: ExistingInventoryBatch;
  onAdvance: () => void;
}

export function ExistingChannelsStep({ batch: savedBatch, onAdvance }: ExistingChannelsStepProps) {
  const { t } = useTranslation();
  const batch = useExistingInventoryBatch(savedBatch.id, { poll: isWaitingForAccess });
  const catalog = useOtaChannelChoices();
  const channels = batch.data?.channels ?? savedBatch.channels;
  const scope = new Set(savedBatch.propertyIds);
  const choiceOf = (code: string) => catalog.choices.find((choice) => choice.code === code);
  const found = useFoundListings({ enabled: channels.some((channel) => choiceOf(channel.channelCode)?.connectByPropertyId) });
  const structures = {
    items: connectableStructures(found.data?.filter((listing) =>
      listing.status === 'Confirmed' && listing.proposedProperty && scope.has(listing.proposedProperty.id),
    )),
    reading: found.isLoading,
  };

  const allGiven = channels.length > 0 && channels.every(isAccessGiven);
  const judged = channels.length > 0 && !batch.isError;
  const sawPending = useRef(false);
  useEffect(() => {
    if (!judged) return;
    if (!allGiven) {
      sawPending.current = true;
      return;
    }
    if (!sawPending.current) return;
    sawPending.current = false;
    onAdvance();
  }, [judged, allGiven, onAdvance]);

  return (
    <div className="flex flex-col gap-4" data-testid="existing-channels-step">
      {catalog.isError ? (
        <StepProblem title={t('octorate.connect.existing.channels.loadFailed')} error={catalog.error} onRetry={() => void catalog.refetch()} testId="existing-channels-load-error" />
      ) : null}
      <Alert variant="info" data-testid="existing-channels-credentials-note">
        {t('octorate.connect.existing.channels.credentials')}
      </Alert>
      {batch.isError ? (
        <StepProblem title={t('octorate.connect.existing.result.statusUnavailable')} error={batch.error} onRetry={() => void batch.refetch()} testId="existing-channels-batch-load-error" />
      ) : !catalog.isPending && !catalog.isError ? (
        <ul className="space-y-3" role="list" aria-label={t('octorate.connect.existing.channels.listLabel')} data-testid="existing-channels-list">
          {channels.map((channel) => (
            <ChannelRow
              key={channel.channelCode}
              code={channel.channelCode}
              name={choiceOf(channel.channelCode)?.name ?? channel.channelCode}
              logoUrl={choiceOf(channel.channelCode)?.logoUrl}
              channel={channel}
              onCheck={() => void batch.refetch()}
              batchId={savedBatch.id}
              connectByPropertyId={choiceOf(channel.channelCode)?.connectByPropertyId === true}
              structures={structures}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
