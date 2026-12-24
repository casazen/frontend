import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { WizardResult, WizardResultRow, type WizardResultTone } from '@/components/shared/wizard/wizard-result';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import { getProblemMessage } from '@/lib/api-errors';
import { formatTaxMoney } from '../../lib/tourist-tax-model';
import { useConfirmCheckIn } from '@/queries/use-checkin-wizard';
import type { CheckInConfirmation } from '@/types/checkin-wizard.types';
import { failedGuestPositions, octorateResultKind, taxCurrencyOf } from '../lib/checkin-wizard-model';

const OCTORATE_ERROR_KEYS: Readonly<Record<string, string>> = {
  octorate_auth: 'checkin.wizard.done.octorateError.octorate_auth',
  octorate_rate_limited: 'checkin.wizard.done.octorateError.octorate_rate_limited',
  octorate_conflict: 'checkin.wizard.done.octorateError.octorate_conflict',
  octorate_not_found: 'checkin.wizard.done.octorateError.octorate_not_found',
  octorate_server: 'checkin.wizard.done.octorateError.octorate_server',
  octorate_guest_rejected: 'checkin.wizard.done.octorateError.octorate_guest_rejected',
};

const TAX_REASON_KEYS: Readonly<Record<string, string>> = {
  tax_not_calculable: 'checkin.wizard.done.taxReason.tax_not_calculable',
  booking_not_active: 'checkin.wizard.done.taxReason.booking_not_active',
};

const OCTORATE_TONE: Record<ReturnType<typeof octorateResultKind>, WizardResultTone> = {
  sent: 'done',
  nothingToSend: 'done',
  failed: 'retry',
  partlyFailed: 'retry',
  notConnected: 'check',
  directSubmission: 'working',
  notActive: 'skipped',
  senderNotChannelManager: 'skipped',
};

const POLICE_TONE: Readonly<Record<string, WizardResultTone>> = {
  AlreadySent: 'done',
  ChannelManagerSends: 'working',
  CasaZen: 'working',
  NotApplicable: 'skipped',
};

interface CheckInWizardDoneProps {
  bookingId: string;
  guestName: string;
  returnPath: string;
  result: CheckInConfirmation;
}

/**
 * "What happens now" (NF-05): one line per element with its state, from what the server answered to the confirmation and nothing assumed.
 * The guests in Octorate (sent, not sent because the sender is not the channel manager, not connected, or failed with the reason and "Retry
 * now", which confirms again), the tourist tax (saved or why not), the police communication of the sender of the property with what happens
 * next, a warning when data already sent to the police changed. This
 * is the end of the flow: it may link out.
 */
export function CheckInWizardDone({ bookingId, guestName, returnPath, result }: CheckInWizardDoneProps) {
  const { t, i18n } = useTranslation();
  const confirm = useConfirmCheckIn(bookingId);
  const [current, setCurrent] = useState(result);
  const [retryError, setRetryError] = useState<string | null>(null);

  const { octorate, tax, alloggiati, state } = current;
  const kind = octorateResultKind(octorate);
  const syncFailed = kind === 'failed' || kind === 'partlyFailed';
  const failed = failedGuestPositions(octorate);
  const errorCode = octorate.guests.find((guest) => guest.errorCode)?.errorCode ?? octorate.reason ?? null;
  const errorText = errorCode && OCTORATE_ERROR_KEYS[errorCode] ? t(OCTORATE_ERROR_KEYS[errorCode]) : t('checkin.wizard.done.octorateError.unknown');
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'it-IT';
  const money = (amount: number) => formatTaxMoney(amount, taxCurrencyOf(state.tax), locale);

  const retry = async () => {
    setRetryError(null);
    try {
      setCurrent(await confirm.mutateAsync());
    } catch (error) {
      setRetryError(getProblemMessage(error, t) ?? t('checkin.wizard.done.retryFailed'));
    }
  };

  // A Swiss stay owes no communication to the Questura: what it owes is the notification of its guests to the canton, which never goes through Octorate.
  const swiss = isSwissNotification(state.guestNotification);
  const octorateLine =
    syncFailed
      ? t(`checkin.wizard.done.octorate.${kind}`, { count: failed.length, reason: errorText })
      : swiss && kind === 'notActive'
        ? t('checkin.wizard.done.octorate.notActiveSwiss')
        : t(`checkin.wizard.done.octorate.${kind}`);

  const taxTotal = state.tax?.total;
  const taxLine = tax.saved
    ? taxTotal == null
      ? t('checkin.wizard.done.tax.savedNoAmount')
      : t('checkin.wizard.done.tax.saved', { amount: money(taxTotal) })
    : t('checkin.wizard.done.tax.notSaved', {
        reason: tax.reason && TAX_REASON_KEYS[tax.reason] ? t(TAX_REASON_KEYS[tax.reason]) : t('checkin.wizard.done.taxReason.unknown'),
      });

  const policeKey = swiss
    ? state.guestNotification === 'Ticino' ? 'SwissTicino' : 'SwissCanton'
    : alloggiati.step === 'Manual' && alloggiati.sender === 'CasaZen' ? 'CasaZen' : alloggiati.step;

  const stay = `${BOOKINGS_PATH}/${bookingId}`;
  const link = (to: string, label: string, testId: string) => (
    <p data-testid={testId}><Link className="font-medium text-primary-text underline underline-offset-4" to={to}>{label}</Link></p>
  );

  return (
    <WizardResult
      title={t('checkin.wizard.done.title')}
      data-testid="checkin-wizard-done"
      primary={{ label: t('checkin.wizard.done.toBooking'), to: returnPath }}
      secondary={{ label: t('checkin.wizard.done.toCompliance'), to: '/app/short-rent/compliance' }}
      footnote={octorate.correctionAfterSend ? (
        <Alert variant="warning" icon={AlertTriangle} data-testid="checkin-wizard-done-correction">{t('checkin.wizard.done.correctionAfterSend')}</Alert>
      ) : undefined}
    >
      <WizardResultRow tone="done" title={t('checkin.wizard.done.description', { guest: guestName })}>
        {tax.saved ? taxLine : null}
      </WizardResultRow>
      {tax.saved ? null : <WizardResultRow tone="check" title={t('checkin.wizard.steps.tax.label')} data-testid="checkin-wizard-done-tax">{taxLine}</WizardResultRow>}
      <WizardResultRow
        tone={OCTORATE_TONE[kind]}
        title={t(syncFailed ? 'checkin.wizard.done.retryTitle' : 'checkin.wizard.done.octorateTitle')}
        data-testid={syncFailed ? 'checkin-wizard-done-retry' : 'checkin-wizard-done-octorate'}
        action={syncFailed && (
          <Button type="button" size="sm" variant="ink" onClick={() => void retry()} loading={confirm.isPending} data-testid="checkin-wizard-retry">
            {t('checkin.wizard.done.retryNow')}
          </Button>
        )}
      >
        <p>{octorateLine}</p>
        {syncFailed && <p role={retryError ? 'alert' : undefined} className={retryError ? 'text-destructive' : undefined}>{retryError ?? t('checkin.wizard.done.retryText')}</p>}
      </WizardResultRow>
      <WizardResultRow tone={POLICE_TONE[policeKey] ?? 'todo'} title={t(swiss ? 'checkin.wizard.done.policeTitleSwiss' : 'checkin.wizard.done.policeTitle')} data-testid="checkin-wizard-done-police">
        <p>{t(`checkin.wizard.done.police.${policeKey}`)}</p>
        {policeKey === 'Manual' && link(`${stay}?tab=alloggiati`, t('checkin.wizard.done.manualGuide'), 'checkin-wizard-done-manual')}
        {swiss && link(`${stay}?tab=alloggiati`, t('checkin.wizard.done.guestNotificationLink'), 'checkin-wizard-done-guest-notification')}
      </WizardResultRow>
    </WizardResult>
  );
}
