import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Copy, Link2, Mail, RotateCw, Send, Wallet, type LucideIcon } from 'lucide-react';
import { WizardResult, WizardResultRow, type WizardResultTone } from '@/components/shared/wizard/wizard-result';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useNow } from '@/hooks/use-now';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus, getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { formatStayDate } from '@/lib/stay-dates';
import { copyTextToClipboard } from '@/lib/utils';
import { useBookingMirror, useCreatePaymentLink, useRetryOctorateSync } from '@/queries/use-bookings';
import { useProperties } from '@/queries/use-properties';
import { activeLink, portalName, splitGuestName, type NewBookingResult, type NewBookingValues } from '../lib/new-booking-model';
import {
  MIRROR_WATCH_MS,
  RETRY_GRACE_MS,
  mirrorLineOf,
  mirrorReadOf,
  nextStepOf,
  paymentLineOf,
  shouldWatchMirror,
  type MirrorLineKind,
  type NextStepKey,
  type PaymentLineKind,
} from '../lib/new-booking-result';

const BOOKINGS_PATH = '/app/short-rent/bookings';

const MIRROR_TONE: Record<MirrorLineKind, WizardResultTone> = {
  pending: 'working',
  synced: 'done',
  failed: 'problem',
  conflict: 'problem',
  datesTaken: 'problem',
  blocked: 'problem',
  waiting: 'problem',
  unreadable: 'problem',
  notFound: 'problem',
};

/** What each state of the channel manager says, in plain words. The keys are written out so that the i18n test finds a missing translation. */
const MIRROR_TEXT_KEYS: Record<MirrorLineKind, string> = {
  pending: 'booking.create.done.channelManager.pending',
  synced: 'booking.create.done.channelManager.synced',
  failed: 'booking.create.done.channelManager.failed',
  conflict: 'booking.create.done.channelManager.conflict',
  datesTaken: 'booking.create.done.channelManager.datesTaken',
  blocked: 'booking.create.done.channelManager.blocked',
  waiting: 'booking.create.done.channelManager.waiting',
  unreadable: 'booking.create.done.channelManager.unreadable',
  notFound: 'booking.create.done.channelManager.notFound',
};

const NEXT_STEP: Record<NextStepKey, { key: string; icon: LucideIcon }> = {
  retryChannelManager: { key: 'booking.create.done.next.retryChannelManager', icon: RotateCw },
  checkChannelManager: { key: 'booking.create.done.next.checkChannelManager', icon: AlertTriangle },
  sendPaymentLink: { key: 'booking.create.done.next.sendPaymentLink', icon: Link2 },
  recordIncome: { key: 'booking.create.done.next.recordIncome', icon: Wallet },
  checkIn: { key: 'booking.create.done.checkin', icon: Mail },
};

interface IssuedLink {
  url: string;
  emailSent: boolean | null;
}

/**
 * "What happens now" after the booking was created, one line for each part with how it stands: the booking in CasaZen, the booking on the channel manager (only
 * for a property that is connected: it is created there after CasaZen has it, so the line goes from "being sent" to its outcome by itself, with «Retry» when it
 * failed) and how the guest pays (the payment link, to copy and to send again, or what the host does by hand). A part that is not completed is said as such,
 * never as done; the one next step the result suggests is the most urgent of them.
 */
export function NewBookingDone({ result, values }: { result: NewBookingResult; values: NewBookingValues }) {
  const { t, i18n } = useTranslation();
  const { booking, channelManager } = result;
  const { hasPermission } = useWorkspace();
  const channels = useCommercialModule('channels');
  const connectorOn = useFeatureFlags().flags.octorateConnector;
  const properties = useProperties({ mode: 'short' });
  const propertyName =
    (Array.isArray(properties.data) ? properties.data : []).find((property) => property.id === values.propertyId)?.name ??
    booking.propertyName ??
    '';

  const day = (date: string) => formatStayDate(date, i18n.language, { day: 'numeric', month: 'long' });
  const from = day(values.checkInDate);
  const to = day(values.checkOutDate);
  const { firstName } = splitGuestName(values.guest.name);
  const guestName = firstName || t('booking.create.done.guestFallback');
  const fullName = values.guest.name.trim().replace(/\s+/g, ' ') || t('booking.create.done.guestFallback');
  const portal = activeLink(values);

  const now = useNow(5_000);
  const [watch, setWatch] = useState(() => ({ since: Date.now(), retried: false }));
  const watchOver = now - watch.since >= MIRROR_WATCH_MS;
  const retrying = watch.retried && now - watch.since < RETRY_GRACE_MS;
  const mirrorOn = channels && connectorOn && channelManager !== false && hasPermission('short-rent', 'booking.read');
  const detail = useBookingMirror(booking.id, {
    enabled: mirrorOn,
    keepWatching: (latest) => shouldWatchMirror({ sync: latest?.octorateSync ?? booking.octorateSync, expected: channelManager, watchOver, retrying }),
  });
  const sync = detail.data?.octorateSync ?? booking.octorateSync;
  const read = mirrorReadOf({ enabled: mirrorOn, isError: detail.isError, notFound: getHttpStatus(detail.error) === 404, hasData: detail.data !== undefined });
  const mirror = mirrorLineOf({ expected: channelManager, sync, read, watchOver, retrying });

  const retry = useRetryOctorateSync();
  const askAgain = () => retry.mutate({ id: booking.id }, { onSuccess: () => setWatch({ since: Date.now(), retried: true }) });
  // «Check again»: the result follows the channel manager for the time it waits once more, so that what the host asked for is not left to a second press.
  const checkAgain = () => {
    setWatch({ since: Date.now(), retried: false });
    void detail.refetch();
  };

  const [link, setLink] = useState<IssuedLink | null>(() => (booking.paymentLinkUrl ? { url: booking.paymentLinkUrl, emailSent: null } : null));
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const paymentLink = useCreatePaymentLink();
  const directBooking = useCommercialModule('direct-booking');
  const canWritePayments = hasPermission('short-rent', 'payment.write');
  const payment = paymentLineOf({ arrangement: values.paymentArrangement, portal: portal !== null, hasLink: link !== null });
  const makeLink = () =>
    paymentLink.mutate(booking.id, {
      onSuccess: (made) => {
        setCopy('idle');
        setLink({ url: made.paymentLinkUrl, emailSent: made.emailSent });
      },
    });
  const copyLink = async () => {
    if (!link) return;
    try {
      await copyTextToClipboard(link.url);
      setCopy('copied');
      setTimeout(() => setCopy('idle'), 2500);
    } catch {
      setCopy('failed');
    }
  };

  const busy = retry.isPending || paymentLink.isPending;
  const nextKey = nextStepOf(mirror, payment);
  const next = NEXT_STEP[nextKey];

  return (
    <WizardResult
      title={t('booking.create.done.title', { name: fullName })}
      detail={t('booking.create.done.description', { property: propertyName, from, to })}
      primary={{ label: t('booking.create.done.open'), to: `${BOOKINGS_PATH}/${booking.id}` }}
      secondary={{ label: t('booking.create.done.toList'), to: BOOKINGS_PATH }}
      footnote={nextKey === 'checkIn' ? undefined : (
        <p className="flex items-start gap-2 border-t border-border pt-3" data-testid="booking-done-next">
          <next.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">{t(next.key, { name: guestName })}</span>
        </p>
      )}
    >
        <WizardResultRow data-testid="booking-done-booking" tone="done" data-state="created" title={t('booking.create.done.booking.title')}>
          <p>{t('booking.create.done.calendar', { from, to })}</p>
        </WizardResultRow>

        {mirror ? (
          <WizardResultRow
            data-testid="booking-done-channel-manager"
            tone={MIRROR_TONE[mirror.kind]}
            data-state={mirror.kind}
            title={t('booking.create.done.channelManager.title')}
            action={
              mirror.kind === 'waiting' || mirror.kind === 'unreadable' ? (
                <Button type="button" size="sm" variant="outline" disabled={busy} loading={detail.isFetching} data-testid="booking-done-channel-manager-refresh" onClick={checkAgain}>
                  {t('booking.create.done.channelManager.refresh')}
                </Button>
              ) : mirror.canRetry ? (
                <Button type="button" size="sm" variant="ink" disabled={busy} loading={retry.isPending} data-testid="booking-done-channel-manager-retry" onClick={askAgain}>
                  <RotateCw aria-hidden="true" className="size-4" />
                  {t('booking.create.done.channelManager.retry')}
                </Button>
              ) : undefined
            }
          >
            <p>{t(MIRROR_TEXT_KEYS[mirror.kind])}</p>
            {mirror.reasonKey ? <p data-testid="booking-done-channel-manager-reason">{t(mirror.reasonKey)}</p> : null}
            {/* The refusal of the last «Retry», while there is still something to retry: once the state has moved on it is no longer the news. */}
            {retry.isError && (mirror.kind === 'failed' || mirror.kind === 'conflict' || mirror.kind === 'datesTaken') ? (
              <p role="alert" className="text-destructive" data-testid="booking-done-channel-manager-error">
                {getProblemMessage(retry.error, t) ?? t('booking.create.done.channelManager.retryFailed')}
              </p>
            ) : null}
          </WizardResultRow>
        ) : null}

        <PaymentLine
          kind={payment}
          portalName={portal ? portalName(portal.channel, t) : ''}
          link={link}
          copy={copy}
          error={booking.paymentLinkError}
          busy={busy}
          working={paymentLink.isPending}
          failure={paymentLink.isError ? (getProblemMessage(paymentLink.error, t) ?? t('booking.create.done.paymentLink.sendFailed')) : null}
          canSend={directBooking && canWritePayments}
          onCopy={() => void copyLink()}
          onSend={makeLink}
        />
        <WizardResultRow data-testid="booking-done-checkin" data-state="checkIn" tone="todo" title={t('booking.create.done.checkinTitle')}>
          <p>{t('booking.create.done.checkin', { name: guestName })}</p>
        </WizardResultRow>
    </WizardResult>
  );
}

interface PaymentLineProps {
  kind: PaymentLineKind;
  portalName: string;
  link: IssuedLink | null;
  copy: 'idle' | 'copied' | 'failed';
  error: string | null | undefined;
  busy: boolean;
  working: boolean;
  failure: string | null;
  canSend: boolean;
  onCopy: () => void;
  onSend: () => void;
}

function PaymentLine({ kind, portalName: portal, link, copy, error, busy, working, failure, canSend, onCopy, onSend }: PaymentLineProps) {
  const { t } = useTranslation();

  if (kind === 'portal') {
    return (
      <WizardResultRow data-testid="booking-done-payment" tone="todo" data-state="portal" title={t('booking.create.done.paymentTitle')}>
        <p>{t('booking.create.done.paymentPortal', { portal })}</p>
      </WizardResultRow>
    );
  }
  if (kind === 'onSite' || kind === 'bankTransfer') {
    return (
      <WizardResultRow data-testid="booking-done-payment" tone="todo" data-state={kind} title={t('booking.create.done.paymentTitle')}>
        <p>{t(kind === 'onSite' ? 'booking.create.done.paymentOnSite' : 'booking.create.done.paymentBankTransfer')}</p>
      </WizardResultRow>
    );
  }
  if (kind === 'none') {
    return (
      <WizardResultRow data-testid="booking-done-payment" tone="todo" data-state="none" title={t('booking.create.done.paymentTitle')}>
        <p>{t('booking.create.done.payment')}</p>
      </WizardResultRow>
    );
  }

  const sendButton = canSend ? (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={busy}
      loading={working}
      data-testid="booking-done-payment-send"
      onClick={onSend}
    >
      <Send aria-hidden="true" className="size-4" />
      {t(link ? 'booking.create.done.paymentLink.resend' : 'booking.create.done.paymentLink.send')}
    </Button>
  ) : undefined;

  if (kind === 'linkMissing') {
    const reason = translateErrorCode(error, t);
    return (
      <WizardResultRow data-testid="booking-done-payment" tone="problem" data-state="linkMissing" title={t('booking.create.done.paymentLink.title')} action={sendButton}>
        <p>{t('booking.create.done.paymentLink.missing')}</p>
        {reason ? <p data-testid="booking-done-payment-reason">{reason}</p> : null}
        {failure ? (
          <p role="alert" className="text-destructive" data-testid="booking-done-payment-error">
            {failure}
          </p>
        ) : null}
      </WizardResultRow>
    );
  }

  const notEmailed = link?.emailSent === false;
  return (
    <WizardResultRow
      data-testid="booking-done-payment"
      tone={notEmailed ? 'problem' : 'done'}
      data-state={notEmailed ? 'linkNotEmailed' : 'linkSent'}
      title={t('booking.create.done.paymentLink.title')}
      action={
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            data-testid="booking-done-payment-copy"
            onClick={onCopy}
          >
            <Copy aria-hidden="true" className="size-4" />
            {t(copy === 'copied' ? 'booking.create.done.paymentLink.copied' : 'booking.create.done.paymentLink.copy')}
          </Button>
          {sendButton}
        </>
      }
    >
      <p>{t(notEmailed ? 'booking.create.done.paymentLink.notEmailed' : 'booking.create.done.paymentLink.sent')}</p>
      {link ? (
        <p
          className="select-all break-all rounded-md border border-border-strong bg-card px-3 py-2 font-mono text-xs text-foreground"
          aria-label={t('booking.create.done.paymentLink.field')}
          role="group"
          data-testid="booking-done-payment-field"
        >
          {link.url}
        </p>
      ) : null}
      {copy === 'failed' ? <p role="alert" className="text-destructive" data-testid="booking-done-payment-fallback">{t('booking.create.done.paymentLink.copyFailed')}</p> : null}
      {canSend ? <p className="text-xs text-foreground/70">{t('booking.create.done.paymentLink.resendHint')}</p> : null}
      {failure ? (
        <p role="alert" className="text-destructive" data-testid="booking-done-payment-error">
          {failure}
        </p>
      ) : null}
    </WizardResultRow>
  );
}
