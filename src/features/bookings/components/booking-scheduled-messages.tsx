import { useRef, useState, type ReactNode } from 'react';
import { Link, generatePath } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Clock, Lock, Pencil, Send, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { NoticeBar } from '@/components/shared/notice-bar';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { StatusPill } from '@/components/shared/status/status-pill';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled } from '@/config/route-manifest';
import { FlowOfRoutine } from '@/features/agents/places/flow-name';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { messageThreadPath } from '@/lib/message-hub-routes';
import {
  useEditScheduledMessage,
  useScheduledMessageIdsBeingWritten,
  useScheduledMessages,
  useSendScheduledMessageNow,
  useSkipScheduledMessage,
} from '@/queries/use-scheduled-messages';
import type { Booking, ScheduledMessage, ScheduledMessageStatus } from '@/types';
import { describeScheduledMessageError } from '../lib/scheduled-message-errors';
import {
  FIX_LABEL_KEYS,
  channelLineOf,
  endedReasonOf,
  failureReasonOf,
  formatOnPropertyClock,
  isOpenStatus,
  missingCodesOf,
  missingItemOf,
  sortedInTimeOrder,
  statusViewOf,
  type FixPlace,
} from '../lib/scheduled-messages';
import { ScheduledMessageEditDialog } from './scheduled-message-edit-dialog';
import { ScheduledMessageText } from './scheduled-message-text';

type FixLinks = Record<FixPlace, string | null>;

const LINK_CLASS = 'rounded-sm font-medium text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The pages a message that waits can be completed on, built from the routes of the app (`ROUTE_MANIFEST`) and opened only for who can open them: the same test the menu uses (the permissions of the page,
 * its flag and the module the account has), so that a link never leads to a page that answers «nessun accesso». The tab Documenti of the booking and the tax step of its check-in are pages of this booking;
 * the property and the routines are other pages.
 */
function useFixLinks(booking: Booking): FixLinks {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const commercialAccess = useCommercialRouteAccess();

  const pageOf = (pattern: string, params?: { id: string }): string | null => {
    const entry = getManifestEntry(pattern);
    if (!entry || !hasEntryPermission(entry, hasPermission) || !isEntryFeatureEnabled(entry, flags) || !commercialAccess(pattern)) return null;
    return params ? generatePath(entry.path, params) : entry.path;
  };

  const bookingPage = pageOf('/app/short-rent/bookings/:id', { id: booking.id });
  const checkInPage = pageOf('/app/short-rent/bookings/:id/check-in', { id: booking.id });
  return {
    guest: bookingPage ? `${bookingPage}?tab=guest` : null,
    tax: checkInPage ? `${checkInPage}?step=tax` : null,
    property: pageOf('/app/short-rent/properties/:id', { id: booking.propertyId }),
    routines: pageOf('/app/short-rent/automations'),
  };
}

interface BookingScheduledMessagesProps {
  booking: Booking;
  canWrite: boolean;
}

/**
 * The messages the routines will send to the guest of this booking, in time order (E05/F07/US02, NF-71, MSG-11): when each goes out on the clock of the property, the routine that holds it,
 * the channel it will use and its state in words (scheduled, sent with a link to the conversation, skipped by a person or by CasaZen with the reason, blocked with what it waits for and where to
 * complete it, failed, expired, cancelled), «Modificato» when the host changed the text and «Inviato fuori orario» when it applies, and the text as it will read. For who may write the booking, «Modifica»,
 * «Salta» and «Invia ora» on the messages the server says can still change.
 *
 * The caller draws it only with the flag `scheduledMessages` on and the permission `booking.read`. A failed read is an unknown state, never the list that was there before (the query keeps old data
 * when a read fails), and a 404 is said as one. The text the host is writing in the dialog of a message is not part of the list: it is kept here, so that an unknown state does not take it away.
 */
export function BookingScheduledMessages({ booking, canWrite }: BookingScheduledMessagesProps) {
  const { t } = useTranslation();
  const agents = useAgentsOn().on;
  const query = useScheduledMessages(booking.id, true);
  const links = useFixLinks(booking);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(() => new Map());
  const keepDraft = (id: string, text: string) => setDrafts((current) => new Map(current).set(id, text));
  const closeEdit = (id: string) => {
    setEditingId((current) => (current === id ? null : current));
    setDrafts((current) => {
      if (!current.has(id)) return current;
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  };
  const draftKept = editingId !== null && drafts.has(editingId);

  let body: ReactNode;
  if (query.isError) {
    const gone = getHttpStatus(query.error) === 404;
    body = (
      <div>
        <ErrorState bare testId="scheduled-messages-error" title={t(gone ? 'booking.scheduledMessages.loadErrorGone' : 'booking.scheduledMessages.loadError')}
          onRetry={gone ? undefined : () => void query.refetch()} />
        {draftKept ? (
          <p className="text-xs text-muted-foreground" data-testid="scheduled-messages-draft-kept">
            {t('booking.scheduledMessages.draftKept')}
          </p>
        ) : null}
      </div>
    );
  } else if (query.data === undefined) {
    body = (
      <div role="status" aria-busy="true" data-testid="scheduled-messages-loading">
        <span className="sr-only">{t('booking.scheduledMessages.loading')}</span>
        <SkeletonLine lines={3} />
      </div>
    );
  } else if (query.data.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-1.5 px-6 py-4 text-center" data-testid="scheduled-messages-empty">
        <span aria-hidden="true" className="mb-1.5 flex size-10 items-center justify-center rounded-md bg-muted text-foreground/70"><Clock className="size-4" /></span>
        <p className="text-[0.9375rem] font-semibold">{t('booking.scheduledMessages.emptyTitle')}</p>
        <p className="max-w-60 text-[0.8125rem] text-muted-foreground">{t(agents ? 'agents.places.messagesHint' : 'booking.scheduledMessages.emptyHint')}</p>
        {links.routines ? (
          <Button asChild size="sm" variant="outline" className="mt-1 pointer-coarse:min-h-11">
            <Link to={links.routines} data-testid="scheduled-messages-routines-link">{t(agents ? 'agents.places.openAgents' : 'booking.scheduledMessages.emptyLink')}</Link>
          </Button>
        ) : null}
      </div>
    );
  } else {
    body = (
      <ol role="list" aria-label={t('booking.scheduledMessages.listLabel')} className="-my-1.5" data-testid="scheduled-messages-list">
        {sortedInTimeOrder(query.data).map((message) => (
          <ScheduledMessageItem
            key={message.id}
            message={message}
            canWrite={canWrite}
            links={links}
            editing={editingId === message.id}
            draft={drafts.get(message.id)}
            onEdit={() => setEditingId(message.id)}
            onEditClosed={() => closeEdit(message.id)}
            onDraft={(text) => keepDraft(message.id, text)}
          />
        ))}
      </ol>
    );
  }

  return (
    <InfoCard divided icon={Clock} title={t('booking.scheduledMessages.title')} data-testid="booking-scheduled-messages">
      {body}
      {query.data?.length && links.routines ? (
        <Link to={links.routines} className="w-fit text-[0.8125rem] font-semibold text-primary-text underline underline-offset-2 hover:no-underline" data-testid="scheduled-messages-manage">
          {t(agents ? 'agents.places.editInAgents' : 'booking.scheduledMessages.manage')}
        </Link>
      ) : null}
    </InfoCard>
  );
}

const LOOK: Readonly<Record<ScheduledMessageStatus, { tone: StatusTone; icon: LucideIcon }>> = {
  Sent: { tone: 'success', icon: Check },
  Scheduled: { tone: 'info', icon: Clock },
  Blocked: { tone: 'neutral', icon: Lock },
  Failed: { tone: 'danger', icon: TriangleAlert },
  Skipped: { tone: 'neutral', icon: X },
  Expired: { tone: 'neutral', icon: X },
  Cancelled: { tone: 'neutral', icon: X },
};

type ConfirmKind = 'skip' | 'send';

type WriteKind = 'edit' | ConfirmKind;

interface ScheduledMessageItemProps {
  message: ScheduledMessage;
  canWrite: boolean;
  links: FixLinks;
  /** The host is editing the text of this message (the section keeps it, so that it survives an unknown state of the list). */
  editing: boolean;
  draft: string | undefined;
  onEdit: () => void;
  onEditClosed: () => void;
  onDraft: (text: string) => void;
}

function ScheduledMessageItem({ message, canWrite, links, editing, draft, onEdit, onEditClosed, onDraft }: ScheduledMessageItemProps) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const edit = useEditScheduledMessage();
  const skip = useSkipScheduledMessage();
  const sendNow = useSendScheduledMessageNow();
  const busy = useScheduledMessageIdsBeingWritten().has(message.id);

  const view = statusViewOf(message.status);
  const look = Object.hasOwn(LOOK, message.status) ? LOOK[message.status] : LOOK.Failed;
  const planned = formatOnPropertyClock(message.plannedAtUtc, message.timeZone, i18n.language);
  const sentAt = formatOnPropertyClock(message.sentAt, message.timeZone, i18n.language, false);
  const name = message.routineName.trim() || t('booking.scheduledMessages.routineUnnamed');
  const editLabel = t('booking.scheduledMessages.edit.actionLabel', { name, when: planned });
  const skipLabel = t('booking.scheduledMessages.skip.actionLabel', { name, when: planned });
  const sendLabel = t('booking.scheduledMessages.sendNow.actionLabel', { name, when: planned });
  const ended = endedReasonOf(message);
  const failure = message.status === 'Failed' ? failureReasonOf(message.blockedReason) : null;
  const missing = missingCodesOf(message);
  const channel = channelLineOf(message);

  const may = { edit: canWrite && message.canEdit, skip: canWrite && message.canSkip, send: canWrite && message.canSendNow };
  const editOpen = editing && may.edit;
  const confirmOpen: ConfirmKind | null = confirm === 'skip' && may.skip ? 'skip' : confirm === 'send' && may.send ? 'send' : null;
  const dialogOpen = editOpen || confirmOpen !== null;
  const openEdit = () => {
    setProblem(null);
    onEdit();
  };
  const closeEdit = () => {
    setProblem(null);
    onEditClosed();
  };
  const openConfirm = (kind: ConfirmKind) => {
    setProblem(null);
    setConfirm(kind);
  };
  const closeConfirm = () => {
    setProblem(null);
    setConfirm(null);
  };

  // ONE write of this card at a time, and the same write pressed again gets the answer of the first instead of a second request. `busy` comes from the mutation cache and reaches the screen a moment after the
  // press (the cache tells React on the next turn of the clock), so two submits in the same instant (a key held down, a double click made by a script) both find the button enabled: this guard does not wait
  // for the screen. Without it the second request is refused by the server with a 409 that would show on the card, right after the toast that says the first one worked.
  const inFlight = useRef<{ kind: WriteKind; running: Promise<void> } | null>(null);
  /** Runs the write unless one is on its way. The same kind pressed again is given the first one's promise; another kind is not started (`null`): nothing is started and nothing is said done. */
  const once = (kind: WriteKind, write: () => Promise<void>): Promise<void> | null => {
    const current = inFlight.current;
    if (current) return current.kind === kind ? current.running : null;
    const running = write().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = { kind, running };
    return running;
  };
  const notStarted = () => Promise.reject(new Error('Another write of this message is on its way'));

  const saveText = (text: string | null): Promise<void> =>
    once('edit', async () => {
      setProblem(null);
      try {
        await edit.mutateAsync({ bookingId: message.bookingId, id: message.id, text });
        closeEdit();
      } catch (error) {
        setProblem(describeScheduledMessageError(error, t));
      } finally {
        edit.reset();
      }
    }) ?? Promise.resolve();

  const confirmSkip = (): Promise<void> =>
    once('skip', async () => {
      setProblem(null);
      try {
        await skip.mutateAsync({ bookingId: message.bookingId, id: message.id });
      } catch (error) {
        setProblem(describeScheduledMessageError(error, t));
        throw error;
      } finally {
        skip.reset();
      }
    }) ?? notStarted();

  const confirmSendNow = (): Promise<void> =>
    once('send', async () => {
      setProblem(null);
      try {
        await sendNow.mutateAsync({ bookingId: message.bookingId, id: message.id });
      } catch (error) {
        setProblem(describeScheduledMessageError(error, t));
        throw error;
      } finally {
        sendNow.reset();
      }
    }) ?? notStarted();

  const problemInDialog = problem ? (
    <p role="alert" className="text-sm text-destructive" data-testid="scheduled-message-dialog-problem">
      {problem}
    </p>
  ) : null;

  return (
    <li data-testid="scheduled-message" data-status={message.status} data-message-id={message.id}>
      <details className="group" open={message.status === 'Failed' || undefined}>
        <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-md py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md', STATUS_TONE_CLASSES[look.tone])}><look.icon className="size-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-semibold leading-snug" data-testid="scheduled-message-routine">{name}</span>
            <time dateTime={message.plannedAtUtc} className="block text-xs text-muted-foreground" data-testid="scheduled-message-time">
              {message.status === 'Blocked' && missing.includes('id_not_verified') ? t('booking.scheduledMessages.afterIdentity') : planned}
            </time>
          </span>
          <StatusPill tone={look.tone} className="shrink-0 whitespace-nowrap" data-testid="scheduled-message-status">{t(view.labelKey)}</StatusPill>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="space-y-2.5 border-b border-[var(--stone-100)] pb-4 pt-1 text-[0.8125rem]">
          {message.edited || message.outsideHours ? (
            <div className="flex flex-wrap gap-1.5">
              {message.edited ? <StatusPill tone="info" icon={Pencil} data-testid="scheduled-message-edited">{t('booking.scheduledMessages.edited')}</StatusPill> : null}
              {message.outsideHours ? <StatusPill tone="neutral" icon={Clock} data-testid="scheduled-message-outside-hours">{t('booking.scheduledMessages.outsideHours')}</StatusPill> : null}
            </div>
          ) : null}
          {channel ? (
            <p className="text-xs text-muted-foreground" data-testid="scheduled-message-channel">
              {[
                message.status === 'Blocked' ? planned : null,
                channel.reasonKey
                  ? t('booking.scheduledMessages.channel.lineNone', { reason: t(channel.reasonKey) })
                  : t('booking.scheduledMessages.channel.line', { channel: t(channel.channelKey) }),
              ].filter(Boolean).join(' · ')}
            </p>
          ) : null}

          <FlowOfRoutine routineId={message.routineId} />

          {message.status === 'Sent' ? (
            <p data-testid="scheduled-message-sent">
              {sentAt ? t('booking.scheduledMessages.sent.at', { when: sentAt }) : t('booking.scheduledMessages.sent.done')}
              {message.sentThreadKey ? (
                <>
                  {' '}
                  <Link to={messageThreadPath(message.sentThreadKey)} className={LINK_CLASS} data-testid="scheduled-message-conversation">
                    {t('booking.scheduledMessages.sent.openConversation')}
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}

          {ended ? (
            <div className="space-y-1" data-testid="scheduled-message-ended">
              {message.status === 'Skipped' && !ended.byPerson ? <p className="font-medium">{t('booking.scheduledMessages.reason.bySystem')}</p> : null}
              <p>{t(ended.reasonKey)}</p>
              {message.status === 'Skipped' && sentAt ? <p>{t('booking.scheduledMessages.sent.skippedAfterSend', { when: sentAt })}</p> : null}
            </div>
          ) : null}

          {failure ? <p data-testid="scheduled-message-failure">{t(failure.reasonKey)}</p> : null}

          {missing.length > 0 ? (
            <NoticeBar tone="warning" className="items-start text-[0.8125rem]">
              <div data-testid="scheduled-message-missing">
                <p className="font-semibold">{t('booking.scheduledMessages.blocked.heading')}</p>
                <ul className="space-y-0.5">
                  {missing.map((code) => {
                    const item = missingItemOf(code);
                    const href = item.fix ? links[item.fix] : null;
                    return (
                      <li key={code} data-code={code}>
                        {t(item.itemKey)}
                        {item.fix && href ? (
                          <>
                            {' '}
                            <Link to={href} className={LINK_CLASS} data-testid={`scheduled-message-fix-${item.fix}`}>
                              {t(FIX_LABEL_KEYS[item.fix])}
                            </Link>
                          </>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                {message.status !== 'Blocked' ? <p className="mt-1" data-testid="scheduled-message-missing-note">{t('booking.scheduledMessages.blocked.willHold')}</p> : null}
              </div>
            </NoticeBar>
          ) : null}

          {message.text ? (
            <details>
              <summary className="cursor-pointer rounded-sm text-[0.8125rem] outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('booking.scheduledMessages.textLabel')}</summary>
              <ScheduledMessageText text={message.text} className="mt-2 text-[0.8125rem]" />
            </details>
          ) : isOpenWithoutText(message) ? (
            <p className="text-muted-foreground" data-testid="scheduled-message-no-text">
              {t('booking.scheduledMessages.textMissing')}
            </p>
          ) : null}

          {may.edit || may.skip || may.send ? (
            <div className="flex flex-wrap gap-2" data-testid="scheduled-message-actions">
              {may.edit ? (
                <Button variant="outline" size="sm" className="pointer-coarse:min-h-11" disabled={busy} aria-label={editLabel} onClick={openEdit} data-testid="scheduled-message-edit">
                  <Pencil aria-hidden="true" className="size-4" />{t('booking.scheduledMessages.edit.action')}
                </Button>
              ) : null}
              {may.skip ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="pointer-coarse:min-h-11"
                  disabled={busy}
                  aria-label={skipLabel}
                  onClick={() => openConfirm('skip')}
                  data-testid="scheduled-message-skip"
                >
                  {t('booking.scheduledMessages.skip.action')}
                </Button>
              ) : null}
              {may.send ? (
                <Button
                  variant="ink"
                  size="sm"
                  className="pointer-coarse:min-h-11"
                  disabled={busy}
                  aria-label={sendLabel}
                  onClick={() => openConfirm('send')}
                  data-testid="scheduled-message-send-now"
                >
                  <Send aria-hidden="true" className="size-4" />{t('booking.scheduledMessages.sendNow.action')}
                </Button>
              ) : null}
            </div>
          ) : null}

          {problem && !dialogOpen ? (
            <p role="alert" className="text-sm text-destructive" data-testid="scheduled-message-problem">
              {problem}
            </p>
          ) : null}
        </div>
      </details>

      {may.edit ? (
        <ScheduledMessageEditDialog
          message={message}
          open={editOpen}
          onOpenChange={(open) => (open ? onEdit() : closeEdit())}
          onSave={saveText}
          busy={busy}
          problem={problem}
          onProblemSeen={() => setProblem(null)}
          draft={draft}
          onDraftChange={onDraft}
        />
      ) : null}

      {may.skip ? (
        <ConfirmationDialog
          open={confirmOpen === 'skip'}
          onOpenChange={(open) => (open ? setConfirm('skip') : closeConfirm())}
          title={t('booking.scheduledMessages.skip.title')}
          description={t('booking.scheduledMessages.skip.description', { name, when: planned })}
          consequences={[
            t('booking.scheduledMessages.skip.consequenceGuest'),
            t('booking.scheduledMessages.skip.consequenceFinal'),
            t('booking.scheduledMessages.skip.consequenceTeam'),
          ]}
          confirmLabel={t('booking.scheduledMessages.skip.confirm')}
          variant="destructive"
          isLoading={busy}
          onConfirm={confirmSkip}
        >
          {problemInDialog}
        </ConfirmationDialog>
      ) : null}

      {may.send ? (
        <ConfirmationDialog
          open={confirmOpen === 'send'}
          onOpenChange={(open) => (open ? setConfirm('send') : closeConfirm())}
          title={t('booking.scheduledMessages.sendNow.title')}
          description={t('booking.scheduledMessages.sendNow.description', { name, when: planned })}
          consequences={[t('booking.scheduledMessages.sendNow.consequenceNow'), t('booking.scheduledMessages.sendNow.consequenceGuest')]}
          confirmLabel={t('booking.scheduledMessages.sendNow.confirm')}
          isLoading={busy}
          onConfirm={confirmSendNow}
        >
          {problemInDialog ??
            (missing.length > 0 ? (
              <div className="space-y-1" data-testid="scheduled-message-send-now-missing">
                <p className="text-sm font-medium">{t('booking.scheduledMessages.sendNow.stillMissing')}</p>
                <ul className="list-disc space-y-0.5 pl-5 text-sm">
                  {missing.map((code) => (
                    <li key={code}>{t(missingItemOf(code).itemKey)}</li>
                  ))}
                </ul>
                <p className="text-sm text-foreground/70">{t('booking.scheduledMessages.sendNow.blockedNote')}</p>
              </div>
            ) : null)}
        </ConfirmationDialog>
      ) : null}
    </li>
  );
}

function isOpenWithoutText(message: ScheduledMessage): boolean {
  return isOpenStatus(message.status) && !message.text;
}
