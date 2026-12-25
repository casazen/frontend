import { useContext, useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleAlert, Clock, Download, FileText, Paperclip, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { messageHubApi } from '@/api/message-hub.api';
import { Button } from '@/components/ui/button';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { AgentReply } from '@/features/agents/places/agent-reply';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Skeleton } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { cn } from '@/lib/utils';
import { useDownloadAttachment, useMessageAttachment } from '@/queries/use-message-thread';
import type { PendingThreadMessage } from '@/queries/use-thread-send';
import type { MessageHubMessage } from '@/types';
import { hideCheckInLink } from '../lib/automatic-message';
import { canRetryReply, replyProblemMessage } from '../lib/reply-problems';
import type { HubThreadItem } from '../lib/thread-items';
import { formatMessageTime, formatMessageTimeToday } from '../lib/thread-format';
import { TranslateButton } from './translate-button';

const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES: readonly string[] = ['video/mp4', 'video/3gpp'];
const AUDIO_TYPES: readonly string[] = ['audio/aac', 'audio/amr', 'audio/mpeg', 'audio/mp4', 'audio/ogg'];

type ShownMedia = 'image' | 'video' | 'audio';

function shownMediaOf(contentType: string): ShownMedia | null {
  if (IMAGE_TYPES.includes(contentType)) return 'image';
  if (VIDEO_TYPES.includes(contentType)) return 'video';
  if (AUDIO_TYPES.includes(contentType)) return 'audio';
  return null;
}

export interface BubbleActions {
  onResend: (message: MessageHubMessage) => void;
  onCheck: () => void;
  checking: boolean;
  onRetryPending: (key: string) => void;
  onEditPending: (item: PendingThreadMessage) => void;
}

interface MessageBubbleProps {
  item: HubThreadItem;
  threadKey: string;
  hostLanguage: string;
  /** Answering asks `booking.write`: without it there is nothing to retry or to send again. */
  canWrite: boolean;
  resent: ReadonlySet<string>;
  actions: BubbleActions;
  /** In the page of a booking who wrote it, the template and whether it was read are under the text. */
  layout?: 'hub' | 'booking';
  unread?: boolean;
}

function useBlobSource(elementRef: RefObject<HTMLImageElement | HTMLVideoElement | HTMLAudioElement | null>, blob: Blob) {
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (elementRef.current) elementRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [elementRef, blob]);
}

function AttachmentImage({ blob, alt }: { blob: Blob; alt: string }) {
  const image = useRef<HTMLImageElement>(null);
  useBlobSource(image, blob);
  return <img ref={image} alt={alt} className="max-h-64 max-w-full rounded-lg border bg-muted object-contain" data-testid="message-attachment-image" />;
}

function AttachmentVideo({ blob, alt }: { blob: Blob; alt: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useBlobSource(video, blob);
  return <video ref={video} controls preload="metadata" playsInline aria-label={alt} className="max-h-80 max-w-full rounded-lg border bg-black" data-testid="message-attachment-video" />;
}

function AttachmentAudio({ blob, alt }: { blob: Blob; alt: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  useBlobSource(audio, blob);
  return <audio ref={audio} controls preload="metadata" aria-label={alt} className="max-w-full" data-testid="message-attachment-audio" />;
}

function AttachmentMedia({ blob, kind, alt }: { blob: Blob; kind: ShownMedia; alt: string }) {
  if (kind === 'video') return <AttachmentVideo blob={blob} alt={alt} />;
  if (kind === 'audio') return <AttachmentAudio blob={blob} alt={alt} />;
  return <AttachmentImage blob={blob} alt={alt} />;
}

/**
 * The file of a message: a picture, a video or a sound is shown in the chat, anything else is a button that downloads it. It is read through
 * the API, which checks the reach of the host and never gives the address of the channel. A file that is gone says «allegato non più
 * disponibile» (the 404 of the API), in simple words, and not a broken picture.
 */
function MessageAttachment({ messageId, contentType, fileName, open }: {
  messageId: string; contentType: string; fileName?: string | null; open?: (messageId: string) => Promise<Blob>;
}) {
  const { t } = useTranslation();
  const shown = shownMediaOf(contentType);
  const picture = useMessageAttachment(messageId, shown !== null, open);
  const download = useDownloadAttachment(open);
  const failure = shown ? picture.error : download.error;
  const gone = failure !== null && failure !== undefined && getHttpStatus(failure) === 404;
  const alt = t(shown === 'video' ? 'messages.attachment.videoAlt' : shown === 'audio' ? 'messages.attachment.audioAlt' : 'messages.attachment.imageAlt');

  if (gone) {
    return (
      <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground" data-testid="message-attachment-unavailable">
        <Paperclip className="size-3.5" aria-hidden="true" />
        {t('messages.attachment.unavailable')}
      </p>
    );
  }
  if (shown) {
    if (picture.isPending) {
      return (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('messages.attachment.loading')}</span>
          <Skeleton className="h-32 w-48 motion-reduce:animate-none" aria-hidden="true" />
        </div>
      );
    }
    return picture.data ? (
      <AttachmentMedia blob={picture.data} kind={shown} alt={alt} />
    ) : (
      <p className="px-1 text-xs text-destructive" role="alert">
        {t('messages.attachment.error')}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="max-w-full"
        loading={download.isPending}
        onClick={() => download.mutate(messageId, { onSuccess: (blob) => saveBlobAs(blob, fileName || t('messages.attachment.fileName')) })}
        data-testid="message-attachment-download"
      >
        <Download className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{fileName || t('messages.attachment.download')}</span>
        {fileName ? <span className="sr-only">{` · ${t('messages.attachment.download')}`}</span> : null}
      </Button>
      {download.isError ? (
        <p className="px-1 text-xs text-destructive" role="alert">
          {t('messages.attachment.error')}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Where a message of a channel is on its way, in simple words (NF-63, UX-09): sent, sending, not sent (the channel refused it: «Riprova» sends
 * it again as a new message) or to check (the outcome is not known: it is looked at on the channel, never sent again by a second send, and
 * «Controlla» reads the conversation again). Each has an icon and a word, so the color is never the only signal.
 */
function DeliveryProblem({ message, canWrite, resent, actions }: { message: MessageHubMessage; canWrite: boolean; resent: boolean; actions: BubbleActions }) {
  const { t } = useTranslation();
  if (message.deliveryState === 'Error') {
    const automatic = message.origin === 'Automation';
    return (
      <div className="max-w-[85%] space-y-1 px-1 text-xs text-destructive" role="alert" data-testid="delivery-error">
        <p className="flex items-center gap-1.5 font-semibold">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {t('messages.state.error')}
        </p>
        <p>{t(automatic ? 'messages.state.automaticErrorHint' : 'messages.state.errorHint')}</p>
        {canWrite && !resent && !automatic ? (
          <Button type="button" variant="outline" size="sm" onClick={() => actions.onResend(message)} data-testid="delivery-retry">
            {t('messages.state.retry')}
          </Button>
        ) : null}
      </div>
    );
  }
  if (message.deliveryState === 'ManualVerify') {
    return (
      <div className="max-w-[85%] space-y-1 px-1 text-xs text-foreground/80" role="alert" data-testid="delivery-needs-verification">
        <p className="flex items-center gap-1.5 font-semibold">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {t('messages.state.needsVerification')}
        </p>
        <p>{t('messages.state.needsVerificationHint')}</p>
        <Button type="button" variant="outline" size="sm" loading={actions.checking} onClick={actions.onCheck} data-testid="delivery-check">
          {t('messages.state.check')}
        </Button>
      </div>
    );
  }
  return null;
}

function PendingProblem({ pending, actions }: { pending: PendingThreadMessage; actions: BubbleActions }) {
  const { t } = useTranslation();
  const retry = canRetryReply(pending.error);
  return (
    <div className="max-w-[85%] space-y-1 px-1 text-xs text-destructive" role="alert" data-testid="pending-error">
      <p className="flex items-center gap-1.5 font-semibold">
        <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
        {t('messages.state.error')}
      </p>
      <p>{replyProblemMessage(pending.error, t)}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => (retry ? actions.onRetryPending(pending.key) : actions.onEditPending(pending))}
        data-testid={retry ? 'pending-retry' : 'pending-edit'}
      >
        {t(retry ? 'messages.state.retry' : 'messages.state.edit')}
      </Button>
    </div>
  );
}

/** The templates live with the routines in Impostazioni, which only the administrators of the agency open. */
function useTemplatesPath(): string | null {
  const { flags } = useFeatureFlags();
  const canConfigure = useContext(WorkspaceContext)?.hasPermission('account', 'org.settings.manage') ?? false;
  return flags.unifiedNavigation && canConfigure ? `${SETTINGS_ROOT}/operations/routines` : null;
}

/**
 * One message of the conversation (NF-61, NF-63): who wrote it (the guest, you, a colleague or the channel's host by name, the assistant),
 * when (Rome time), its text as plain text, its file, where it is on its way when it is a message of a channel, and, for a message of the
 * guest, a button that translates it into the language of the host, labelled «traduzione automatica». A message the host is sending shows
 * as «sending», and one that did not go says why and offers the way on. The interface says «il canale» and never who carries the
 * message (NF-12).
 */
export function MessageBubble({ item, threadKey, hostLanguage, canWrite, resent, actions, layout = 'hub', unread = false }: MessageBubbleProps) {
  const { t, i18n } = useTranslation();
  const { message, pending } = item;
  const sending = pending?.status === 'sending';
  const state = message?.deliveryState;
  const automatic = message?.origin === 'Automation';
  const text = automatic && !canWrite ? hideCheckInLink(item.text, t('messages.thread.linkHidden')) : item.text;
  const hasText = text.trim().length > 0;
  const templatesPath = useTemplatesPath();
  const booking = layout === 'booking';
  const template = message?.template?.name;
  const delivery = state === 'Sent' ? (
    <span className="inline-flex items-center gap-0.5" data-testid="delivery-sent">
      <Check className="size-3" aria-hidden="true" />
      {t('messages.state.sent')}
    </span>
  ) : state === 'Created' || state === 'WaitingAuthorization' ? (
    <span className="inline-flex items-center gap-0.5" data-testid="delivery-sending">
      <Clock className="size-3" aria-hidden="true" />
      {t('messages.state.sending')}
    </span>
  ) : null;
  const when = sending ? t('messageThread.sending') : item.at ? formatMessageTimeToday(item.at, i18n.language) : null;
  const meta = booking ? (
    <p className={cn('flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.8125rem] text-muted-foreground max-md:text-xs', item.mine ? 'md:justify-end' : 'md:pl-12')}>
      {template && (
        <span data-testid="message-template" className="inline-flex max-w-full items-center gap-1 text-xs font-medium text-foreground/85 max-md:text-primary-text md:rounded-full md:border md:border-[var(--stone-300)] md:bg-[var(--stone-50)] md:px-2 md:py-0.5">
          <FileText aria-hidden="true" className="size-3 shrink-0" />
          {templatesPath
            ? <Link to={templatesPath} className="underline-offset-2 hover:underline" data-testid="message-template-link">{t('messages.thread.templateNamed', { name: template })}</Link>
            : t('messages.thread.templateNamed', { name: template })}
        </span>
      )}
      <span>{[item.author, when].filter(Boolean).join(' · ')}</span>
      {item.mine && message?.readAt ? <span>· {t('messages.state.read')}</span> : delivery ? <>· {delivery}</> : null}
      {unread ? <span className="font-semibold text-danger-foreground">· {t('messages.state.unread')}</span> : null}
    </p>
  ) : (
    <p className="flex flex-wrap items-center gap-x-1 px-1 text-xs text-muted-foreground">
      <span className="font-semibold text-foreground">{item.author}</span>
      {message?.template?.name && (
        <span data-testid="message-template">
          {'· '}
          {templatesPath ? (
            <Link to={templatesPath} className="underline-offset-2 hover:underline" data-testid="message-template-link">{t('messages.thread.template', { name: message.template.name })}</Link>
          ) : t('messages.thread.template', { name: message.template.name })}
        </span>
      )}
      {sending ? <span>{`· ${t('messageThread.sending')}`}</span> : item.at ? <span>{`· ${formatMessageTime(item.at, i18n.language)}`}</span> : null}
      {delivery}
    </p>
  );

  return (
    <div
      className={cn('flex flex-col gap-1', item.mine ? 'items-end' : 'items-start')}
      data-testid="message-bubble"
      data-direction={message?.direction ?? 'Outbound'}
      data-origin={message?.origin}
    >
      {booking ? null : meta}
      <div className={cn(booking ? ['flex max-w-full flex-col gap-1 max-md:max-w-[86%] max-md:rounded-lg max-md:border max-md:px-3 max-md:py-2.5', item.mine ? 'max-md:rounded-br-sm max-md:border-transparent max-md:bg-(--ink-100) md:items-end' : 'max-md:rounded-bl-sm max-md:bg-card md:items-start'] : 'contents')}>
      {hasText ? (
        <div
          className={cn(
            'max-w-[min(85%,60ch)] whitespace-pre-wrap rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere]',
            item.mine ? 'rounded-tr-sm' : 'rounded-tl-sm',
            booking && (item.mine ? 'md:border-primary/25 md:bg-primary-soft' : 'md:border-[var(--stone-200)] md:bg-[var(--stone-50)]'),
            booking ? 'rounded-lg text-foreground max-md:max-w-none max-md:rounded-none max-md:border-0 max-md:p-0' : automatic ? 'border-dashed bg-muted text-foreground' : item.mine
              ? threadKey.startsWith('wa:') ? 'border-success-border bg-success-soft text-foreground' : 'border-transparent bg-primary text-primary-foreground'
              : 'bg-card shadow-sm',
            sending && 'opacity-70',
          )}
        >
          {text}
        </div>
      ) : null}
      {booking ? meta : null}
      </div>
      {!hasText && !message?.attachment && threadKey.startsWith('wa:') && <p className="text-sm text-muted-foreground">{t('messages.whatsApp.contentUnavailable')}</p>}
      {message?.attachment ? (
        <MessageAttachment
          messageId={message.id}
          contentType={message.attachment.contentType}
          fileName={message.attachment.fileName}
          open={threadKey.startsWith('wa:') ? (id) => messageHubApi.whatsAppMedia(threadKey, id) : undefined}
        />
      ) : null}
      {message?.agent ? <AgentReply agent={message.agent} canReply={canWrite} /> : null}
      {message ? <DeliveryProblem message={message} canWrite={canWrite} resent={resent.has(message.id)} actions={actions} /> : null}
      {pending?.status === 'failed' ? <PendingProblem pending={pending} actions={actions} /> : null}
      {message && !threadKey.startsWith('wa:') && message.direction === 'Inbound' && hasText ? (
        <div className="flex max-w-[85%] flex-wrap items-start gap-1">
          <TranslateButton threadKey={threadKey} source={{ messageId: message.id }} targetLanguage={hostLanguage} label={t('messages.thread.translate')} />
        </div>
      ) : null}
    </div>
  );
}
