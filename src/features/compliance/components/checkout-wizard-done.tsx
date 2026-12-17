import { useContext } from 'react';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { interventionPath, requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Clock, type LucideIcon } from 'lucide-react';
import { WizardDone } from '@/components/shared/wizard/wizard-done';
import { guestDataCompletionPath } from '@/features/bookings/lib/stay-actions';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { CheckoutResultTone, CheckoutWizardCompleteResult } from '@/types/compliance.types';
import { NEXT_STEP_KEYS, checkoutNextStepOf, checkoutResultLines, swissNotificationStateOf } from '../lib/checkout-result';

const TONE_ICON: Record<Exclude<CheckoutResultTone, 'done'>, LucideIcon> = {
  attention: Clock,
  problem: AlertTriangle,
};

/**
 * "What happens now" after the check-out (CO-17, NF-45, NF-05): one line for each element with its own state, and one suggested next step. Every line
 * comes from what the server answered to the completion, never from an assumption: the departure, the Alloggiati communication (for a Swiss stay,
 * the notification of the guests to the canton), the cleaning, the tourist tax and the property. A line that is not completed is said as such, never
 * as done. It is the end of the flow, so it may link out: back to the booking, to the compliance summary and, when the communication is still to send,
 * to its tab.
 *
 * The channel manager has one neutral line, for a booking that is on it (`channelManager`) and only with the connector on: the server passes the departure to
 * it by itself, and nothing that a screen can read says how that went, so the result reads no state of the channel manager, polls nothing, offers no retry and
 * never sends the host there as the next step.
 */
export function CheckoutDone({
  bookingId,
  guestName,
  result,
  channelManager,
}: {
  bookingId: string;
  guestName: string;
  result: CheckoutWizardCompleteResult;
  channelManager: boolean;
}) {
  const { t } = useTranslation();
  const compliance = useCommercialModule('compliance');
  const operations = useCommercialModule('operations');
  const channels = useCommercialModule('channels');
  const connectorOn = useFeatureFlags().flags.octorateConnector;

  const workspace = useContext(WorkspaceContext);
  const cleaningLink = result.serviceRequestId && workspace?.hasPermission('short-rent', 'property.read')
    ? { to: interventionPath(result.serviceRequestId), label: t('requestWizard.housekeeping.follow') }
    : !result.serviceRequestId && result.wizard.cleaning.choice === 'Request' && workspace?.hasPermission('short-rent', 'servicerequest.write')
      ? { to: requestInterventionPath(result.wizard.stay.propertyId, { bookingId, type: result.wizard.cleaning.category ?? 'cleaning' }), label: t('requestWizard.housekeeping.request') }
      : undefined;
  const lines = checkoutResultLines(result, channels && connectorOn && channelManager, t).filter(line =>
    (operations || line.element !== 'cleaning') && (compliance || (line.element !== 'alloggiati' && line.element !== 'guestNotification')),
  );
  const next = checkoutNextStepOf({
    alloggiatiSent: !compliance || result.wizard.alloggiati.sent,
    propertyReady: result.propertyReady,
    swissNotification: compliance ? swissNotificationStateOf(result.wizard) : null,
  });

  return (
    <WizardDone
      title={t('compliance.checkout.done.title')}
      description={t('compliance.checkout.done.description', { guest: guestName })}
      whatNext={lines.map((line) =>
        line.tone === 'done' ? { text: line.text } : { text: line.text, icon: TONE_ICON[line.tone], tone: line.tone },
      )}
      primary={{ label: t('compliance.checkout.backToBooking'), to: `/app/short-rent/bookings/${bookingId}` }}
      secondary={compliance ? { label: t('compliance.checkout.done.compliance'), to: '/app/short-rent/compliance' } : undefined}
    >
      <div className="space-y-4" data-testid="checkout-done-details">
        {operations && cleaningLink && (
          <Link to={cleaningLink.to} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4" data-testid="checkout-done-cleaning">
            {cleaningLink.label}
          </Link>
        )}
        <div className="border-t py-3" data-testid="checkout-done-next">
          <p className="text-sm font-medium">{t('compliance.checkout.done.next.title')}</p>
          <p className="mt-1 text-sm">{t(NEXT_STEP_KEYS[next])}</p>
          {next === 'sendAlloggiati' && (
            <Link
              to={guestDataCompletionPath(bookingId)}
              className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              data-testid="checkout-done-alloggiati-link"
            >
              {t('compliance.checkout.done.next.alloggiatiLink')}
            </Link>
          )}
          {(next === 'notifyGuests' || next === 'checkGuestNotification') && (
            <Link
              to={guestDataCompletionPath(bookingId)}
              className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              data-testid="checkout-done-guest-notification-link"
            >
              {t('compliance.checkout.done.next.guestNotificationLink')}
            </Link>
          )}
        </div>
      </div>
    </WizardDone>
  );
}
