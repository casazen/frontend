import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Ban, Check, Clock, Copy, Link2, Loader2, Mail, TriangleAlert, type LucideIcon } from 'lucide-react';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { addDays, formatStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { cn, copyTextToClipboard, formatDateTime } from '@/lib/utils';
import { getCheckInSessionStatusLabel } from '@/lib/i18n-labels';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useCheckInLinkDelivery } from '@/queries/use-checkin-link-delivery';
import {
  checkInEmailErrorLabel,
  useBookingCheckInSession,
  useCreateCheckInLink,
  useResendCheckInLink,
} from '@/queries/use-checkin';
import type { CheckInLinkDelivery } from '@/types/checkin-link.types';
import type { CheckInLinkResponse, CheckInSessionStatusDto, GuestCheckInSessionStatus } from '@/types/public-checkin.types';
import { describeDelivery, linkToCopy, type DeliveryLine, type DeliveryTone } from '../lib/checkin-link-delivery';
import { isSwissNotification } from '../lib/swiss-stay-notice';

import { DetailRow, DetailRows } from './detail-rows';
import { GuestPortalLinkPanel } from './guest-portal-link-panel';

const STATUS_VARIANT: Record<GuestCheckInSessionStatus, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  Inviato: 'secondary',
  InCompilazione: 'outline',
  Completo: 'default',
  AlloggiatiInviato: 'default',
  Scaduto: 'destructive',
};

const DELIVERY_TONE: Record<DeliveryTone, { Icon: LucideIcon; icon: string; spin?: boolean }> = {
  done: { Icon: Check, icon: 'text-green-600' },
  working: { Icon: Loader2, icon: 'text-muted-foreground', spin: true },
  waiting: { Icon: Clock, icon: 'text-muted-foreground' },
  problem: { Icon: TriangleAlert, icon: 'text-destructive' },
};

type CopiedLink = 'delivery' | 'issued' | null;

interface CheckInLinkPanelProps {
  bookingId: string;
  arrivalDay?: string;
  canWrite: boolean;
  children?: ReactNode;
  useGuestPortal?: boolean;
  identity?: ReactNode;
  arrivalActions?: boolean;
  onShowGuestData?: () => void;
  /** The Ospiti tab: the guests are right above, so the link keeps only its four actions. */
  essential?: boolean;
  messagesTo?: string;
}

function EmailState({ session }: { session: CheckInSessionStatusDto }) {
  const { t } = useTranslation();
  switch (session.emailStatus) {
    case 'Sent':
      return (
        <p data-testid="checkin-link-email">
          {session.sentAt ? t('checkin.link.email.sentAt', { date: formatDateTime(session.sentAt) }) : t('checkin.link.email.sent')}
        </p>
      );
    case 'Queued':
      return (
        <p className="flex items-center gap-2" data-testid="checkin-link-email">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t('checkin.link.email.queued')}
        </p>
      );
    case 'Failed':
      return (
        <div data-testid="checkin-link-email">
          <NoticeBar tone="danger">{t('checkin.link.email.failed', { reason: checkInEmailErrorLabel(session.emailError, t) })}</NoticeBar>
        </div>
      );
    case 'NotRequested':
      return (
        <p data-testid="checkin-link-email">
          {t('checkin.link.email.notRequested')}
        </p>
      );
    default:
      return null;
  }
}

interface DeliveryStateProps {
  delivery: CheckInLinkDelivery;
  line: DeliveryLine;
  link: string | null;
  copied: boolean;
  busy: boolean;
  onCopy: (link: string) => void;
}

/**
 * Where the link stands on its way to the guest (E23/F01/US02, NF-122): sent by e-mail or in the chat of the portal, on its way, waiting for something that is
 * not the host's to do (the chat of the portal, the conversation, the IP addresses) or failed, with the sentence that says why and, for who may copy it,
 * «Copia link». It never names who carries the message: it says «la chat del portale». A link that has not left is never shown as sent.
 */
function DeliveryState({ delivery, line, link, copied, busy, onCopy }: DeliveryStateProps) {
  const { t } = useTranslation();
  const { Icon, icon, spin } = DELIVERY_TONE[line.tone];

  return (
    <div className="space-y-2" role={line.tone === 'problem' ? 'alert' : 'status'} data-testid="checkin-delivery" data-state={delivery.state}>
      <p className={cn('flex items-start gap-2 text-sm font-medium', line.tone === 'problem' && 'text-destructive')} data-testid="checkin-delivery-state">
        <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', icon, spin && 'animate-spin motion-reduce:animate-none')} />
        <span>
          {t(line.labelKey)}
          {line.tone === 'done' && delivery.sentAt ? (
            <span className="font-normal text-muted-foreground"> {t('checkin.link.delivery.sentOn', { date: formatDateTime(delivery.sentAt) })}</span>
          ) : null}
        </span>
      </p>
      {line.hintKey ? (
        <p className="text-sm text-muted-foreground" data-testid="checkin-delivery-hint">
          {t(line.hintKey)}
        </p>
      ) : null}
      {link ? (
        <div className="space-y-1">
          <Button variant="outline" size="sm" className="min-h-11 md:min-h-0" disabled={busy} onClick={() => onCopy(link)} data-testid="checkin-delivery-copy">
            {copied ? <Check className="mr-2 h-4 w-4 text-green-600" /> : <Copy className="mr-2 h-4 w-4" />}
            {t('checkin.copyLink')}
          </Button>
          <p className="text-xs text-muted-foreground">{t('checkin.link.delivery.carryIt')}</p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Guest check-in link of a booking, host side (CO-09): status of the current link and of its email, a new link sent by
 * email (also the reminder) or generated to copy. The API returns the link whatever happens to the email, so a wrong
 * address or a provider error never leaves the host without a way to reach the guest.
 *
 * With the connector of the channel manager (`octorateConnector`) and one of the flags of the check-in link for portal bookings on (`portalChatCheckInLink`,
 * `guestContactInfo`, E23/F01, NF-122) it also says where the link stands on its way to a guest who has no e-mail address: sent in the chat of the portal,
 * waiting for the chat, for the conversation or for the IP addresses, or failed, and offers «Copia link» to who may copy a link (`booking.write`). With the
 * connector off, or both flags off, it reads and shows nothing of it.
 */
export function CheckInLinkPanel({ bookingId, arrivalDay, canWrite, children, useGuestPortal = false, identity, arrivalActions, onShowGuestData, essential, messagesTo }: CheckInLinkPanelProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { data: session, isLoading, isError, refetch } = useBookingCheckInSession(bookingId);
  const submitted = session?.status === 'Completo' || session?.status === 'AlloggiatiInviato';
  const guestData = useAlloggiatiStatus(bookingId, submitted);
  const deliveryOn = !useGuestPortal && flags.octorateConnector && (flags.portalChatCheckInLink || flags.guestContactInfo);
  const delivery = useCheckInLinkDelivery(bookingId, deliveryOn);
  const resend = useResendCheckInLink(bookingId);
  const create = useCreateCheckInLink(bookingId);
  const [issued, setIssued] = useState<CheckInLinkResponse | null>(null);
  const [copied, setCopied] = useState<CopiedLink>(null);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="checkin-link-loading">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('checkin.sessionLoading')}
      </div>
    );
  }

  if (isError || !session) {
    return (
      <div className="space-y-2" data-testid="checkin-link-error">
        <p className="text-sm text-destructive">{t('checkin.link.loadError')}</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          {t('checkin.link.retry')}
        </Button>
      </div>
    );
  }

  const status = session.status ?? null;
  const completed = submitted;
  const hasLink = status !== null && !completed;
  const busy = resend.isPending || create.isPending;
  const swiss = guestData.isSuccess && isSwissNotification(guestData.data.guestNotification);
  // Until the status says which notification the stay owes, the line names none: a Swiss stay must never read "Alloggiati Web", not even for a moment.
  const completedKey = session.manualReleaseAt ? 'checkInFollowUp.manuallyCompleted' : !guestData.isSuccess || (essential && guestData.data.dataComplete !== false)
    ? 'checkin.link.submitted'
    : guestData.data.dataComplete === false
      ? 'dashboard.today.note.submittedIncomplete'
      : swiss
        ? 'checkin.link.completedSwiss'
        : 'checkin.link.completed';

  const deliveryGone = delivery.isError && getHttpStatus(delivery.error) === 404;
  const deliveryUnreadable = delivery.isError && !deliveryGone;
  const deliveryData = delivery.isError ? undefined : delivery.data;
  const deliveryLine = describeDelivery(deliveryData, { emailStatus: session.emailStatus, linkClosed: completed || status === 'Scaduto' });
  const deliveryLink = linkToCopy(deliveryData, deliveryLine, canWrite);
  // The line of the e-mail stays where it adds the real outcome of an e-mail the delivery handed to the queue (sent, still queued, refused by the provider); beside a link that
  // goes by the chat, or that waits, it would only say that no e-mail was sent, so it waits for the answer about the delivery instead of showing and then taking it back.
  const emailWasHandedOver = deliveryData?.channel === 'Email' && deliveryData.state === 'Sent';
  const showEmailState = hasLink && status !== 'Scaduto' && !delivery.isLoading && (deliveryLine === null || emailWasHandedOver);

  const reminded = Boolean(session.reminderSentAt && session.sentAt && session.emailStatus === 'Sent');
  const mentionEmail = !reminded && showEmailState && session.emailStatus !== undefined && session.emailStatus !== null
    && (!useGuestPortal || Boolean(session.reminderSentAt) || (session.showCheckInFollowUp && session.emailStatus === 'Failed') || session.emailStatus === 'Sent');
  const emailFailed = mentionEmail && session.emailStatus === 'Failed';
  const emailRow = mentionEmail && !emailFailed;
  const reminderRow = reminded;
  const nextRow = flags.checkInFollowUp && arrivalDay && !completed && session.emailStatus === 'Sent'
    && romeDateOf(session.reminderSentAt) === addDays(arrivalDay, -2) && todayInRome() < addDays(arrivalDay, -1) ? addDays(arrivalDay, -1) : null;
  const expiryRow = !arrivalActions && hasLink && Boolean(session.expiresAt) && status !== 'Scaduto';

  const copy = async (link: string, which: Exclude<CopiedLink, null>) => {
    try {
      await copyTextToClipboard(link);
      setCopied(which);
      toast.success(t('checkin.linkCopied'));
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error(t(which === 'delivery' ? 'checkin.link.delivery.copyFailed' : 'checkin.link.copyFailed'));
    }
  };

  const onIssued = (data: CheckInLinkResponse) => {
    setCopied(null);
    setIssued(data);
  };

  return (
    <div className="space-y-3" data-testid="checkin-link-panel">
      {!arrivalActions && <div className="flex flex-wrap items-center gap-2">
        {status ? (
          <Badge variant={STATUS_VARIANT[status] ?? 'secondary'} data-testid="checkin-session-badge">
            {getCheckInSessionStatusLabel(status, t)}
          </Badge>
        ) : (
          <span className="text-sm text-muted-foreground" data-testid="checkin-session-none">
            {t('checkin.link.none')}
          </span>
        )}
      </div>}

      {completed && !arrivalActions && (
        <div className="space-y-1">
          <p className="text-sm text-foreground/75">
            {t(completedKey)}
          </p>
          {onShowGuestData ? (
            <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={onShowGuestData} data-testid="checkin-show-guest-data">
              {t(swiss ? 'checkin.link.showGuestNotification' : 'checkin.link.showGuestData')}
            </Button>
          ) : null}
        </div>
      )}
      {identity}
      {deliveryData && deliveryLine ? (
        <DeliveryState
          delivery={deliveryData}
          line={deliveryLine}
          link={deliveryLink}
          copied={copied === 'delivery'}
          busy={busy}
          onCopy={(link) => void copy(link, 'delivery')}
        />
      ) : null}
      {deliveryUnreadable ? (
        <div className="space-y-2" data-testid="checkin-delivery-error">
          <p className="text-sm text-muted-foreground">{t('checkin.link.delivery.loadError')}</p>
          <Button variant="outline" size="sm" className="min-h-11 md:min-h-0" onClick={() => void delivery.refetch()}>
            {t('checkin.link.retry')}
          </Button>
        </div>
      ) : null}
      {emailFailed ? <EmailState session={session} /> : null}
      {emailRow || reminderRow || nextRow || expiryRow ? (
        <DetailRows>
          {emailRow ? <DetailRow label={t('checkin.link.rows.email')}><EmailState session={session} /></DetailRow> : null}
          {reminderRow ? <DetailRow label={t('checkin.link.rows.reminder')}>{t('checkInFollowUp.reminder', { date: formatDateTime(session.sentAt!) })}</DetailRow> : null}
          {nextRow ? <DetailRow label={t('checkin.link.rows.next')}>{t('checkInFollowUp.next', { date: formatStayDate(nextRow, i18n.language) })}</DetailRow> : null}
          {expiryRow ? <DetailRow label={t('checkin.link.rows.expiry')} testId="checkin-link-expiry">{t('checkin.link.expiresAt', { date: formatDateTime(session.expiresAt!) })}</DetailRow> : null}
        </DetailRows>
      ) : null}
      {status === 'Scaduto' && <NoticeBar tone="warning" icon={Clock}>{t('checkin.link.expired')}</NoticeBar>}
      {!completed && !session.canIssueLink && (
        <div data-testid="checkin-link-not-eligible">
          <NoticeBar tone="neutral" icon={Ban}>{t('checkin.link.notEligible')}</NoticeBar>
        </div>
      )}

      {!useGuestPortal && issued && canWrite && session.canIssueLink && !completed && status !== 'Scaduto' && (
        <div className="space-y-2.5 rounded-md border bg-[var(--stone-50)] p-3.5" data-testid="checkin-link-issued">
          <p className="text-sm font-semibold">{t('checkin.link.issuedTitle')}</p>
          <p className="text-[0.8125rem]">{t('checkin.link.copyHint', { date: formatDateTime(issued.expiresAt) })}</p>
          <div className="flex items-center gap-2">
            <Input value={issued.checkInLink} readOnly className="font-mono text-xs" aria-label={t('checkin.link.copyTitle')} />
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void copy(issued.checkInLink, 'issued')}
              aria-label={t('checkin.copyLink')}
              data-testid="checkin-link-copy"
              data-guide-step
            >
              {copied === 'issued' ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
              {t('checkin.copyLink')}
            </Button>
          </div>
        </div>
      )}

      {!useGuestPortal && canWrite && session.canIssueLink && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => resend.mutate(undefined, { onSuccess: onIssued })}
              data-testid="checkin-resend-button"
              data-guide-step
            >
              {resend.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
              {session.showCheckInFollowUp ? t('checkInFollowUp.sendReminder') : t(status ? 'checkin.resendLink' : 'checkin.link.sendByEmail')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              disabled={busy}
              onClick={() => create.mutate(undefined, { onSuccess: onIssued })}
              data-testid="checkin-generate-button"
            >
              {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
              {t('checkin.link.generateToCopy')}
            </Button>
          </div>
          {hasLink && status !== 'Scaduto' && (
            <NoticeBar tone="warning">{t('checkin.link.replaceWarning')}</NoticeBar>
          )}
        </div>
      )}
      {useGuestPortal && canWrite && (session.canIssueLink || completed) && (
        <GuestPortalLinkPanel bookingId={bookingId} essential={essential} messagesTo={messagesTo} checkIn={{
          ready: completed || (hasLink && status !== 'Scaduto'),
          reminder: session.showCheckInFollowUp && !completed,
          prepare: session.canIssueLink ? () => create.mutateAsync() : undefined,
        }} />
      )}
      {children}
    </div>
  );
}
