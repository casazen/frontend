import { useContext, useEffect, useRef } from 'react';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { interventionPath, requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Clock, type LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { guestDataCompletionPath } from '@/features/bookings/lib/stay-actions';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { CheckoutResultTone, CheckoutWizardCompleteResult } from '@/types/compliance.types';
import { useCheckoutWizard } from '../use-compliance';
import { PropertyReadyDeclaration } from './property-ready-declaration';
import { NEXT_STEP_KEYS, checkoutNextStepOf, checkoutResultLines, swissNotificationStateOf } from '../lib/checkout-result';

const TONE_ICON: Record<CheckoutResultTone, LucideIcon> = {
  done: CheckCircle2,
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
  declareReady = false,
}: {
  bookingId: string;
  guestName: string;
  result: CheckoutWizardCompleteResult;
  channelManager: boolean;
  /** The property is declared ready here, after the closing (one-page check-out), instead of from the compliance page. */
  declareReady?: boolean;
}) {
  const { t } = useTranslation();
  const compliance = useCommercialModule('compliance');
  const operations = useCommercialModule('operations');
  const channels = useCommercialModule('channels');
  const connectorOn = useFeatureFlags().flags.octorateConnector;

  const phone = useMediaQuery(PHONE_QUERY);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  const workspace = useContext(WorkspaceContext);
  const cleaningLink = result.serviceRequestId && workspace?.hasPermission('short-rent', 'property.read')
    ? { to: interventionPath(result.serviceRequestId), label: t('requestWizard.housekeeping.follow') }
    : !result.serviceRequestId && result.wizard.cleaning.choice === 'Request' && workspace?.hasPermission('short-rent', 'servicerequest.write')
      ? { to: requestInterventionPath(result.wizard.stay.propertyId, { bookingId, type: result.wizard.cleaning.category ?? 'cleaning' }), label: t('requestWizard.housekeeping.request') }
      : undefined;
  const live = useCheckoutWizard(bookingId, declareReady).data;
  const ready = live?.propertyReady ?? result.wizard.propertyReady;
  const lines = checkoutResultLines(result, channels && connectorOn && channelManager, t).filter(line =>
    !(declareReady && line.element === 'propertyReady') && (operations || line.element !== 'cleaning') && (compliance || (line.element !== 'alloggiati' && line.element !== 'guestNotification')),
  );
  const next = checkoutNextStepOf({
    alloggiatiSent: !compliance || result.wizard.alloggiati.sent,
    propertyReady: declareReady ? Boolean(ready.readyAt) : result.propertyReady,
    swissNotification: compliance ? swissNotificationStateOf(result.wizard) : null,
  });

  const swiss = isSwissNotification(result.wizard.guestNotification?.kind);
  const button = 'h-auto min-h-9 whitespace-normal py-1.5 text-[13px] max-md:min-h-11 max-md:w-full';

  return (
    <InfoCard divided className={declareReady ? 'max-w-3xl' : undefined} title={t(declareReady ? 'compliance.checkout.onePage.doneTitle' : 'compliance.checkout.done.title')} icon={declareReady ? CheckCircle2 : undefined} tone={declareReady ? 'success' : undefined} titleRef={titleRef} data-testid="checkout-done-details">
      <p className="text-sm">{t('compliance.checkout.done.description', { guest: guestName })}</p>
      <section aria-label={t('wizard.done.whatNext')}>
      <ul role="list" className="space-y-1.5 text-[13px]">
        {lines.map((line) => {
          const Icon = TONE_ICON[line.tone];
          return (
            <li key={line.element} data-tone={line.tone} className="flex items-start gap-2">
              <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', line.tone === 'done' ? 'text-success-foreground' : line.tone === 'problem' ? 'text-danger-foreground' : 'text-warning-foreground')} />
              <span className="min-w-0 wrap-break-word">{line.text}</span>
            </li>
          );
        })}
      </ul>
      </section>
      {declareReady && <PropertyReadyDeclaration bookingId={bookingId} propertyReady={ready} />}
      <div className="space-y-2" data-testid="checkout-done-next">
        {declareReady && next === 'markReady' ? null : (
          <>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('compliance.checkout.done.next.title')}</h3>
            <p className="text-sm">{t(NEXT_STEP_KEYS[next])}</p>
          </>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {compliance && (
            <Button asChild variant={declareReady ? 'outline' : 'ink'} className={button}>
              <Link to="/app/short-rent/compliance" data-testid="wizard-done-secondary">{t('compliance.checkout.done.compliance')}</Link>
            </Button>
          )}
          {compliance && (
            <Button asChild variant="outline" className={button}>
              <Link to={guestDataCompletionPath(bookingId)} data-testid={swiss ? 'checkout-done-guest-notification-link' : 'checkout-done-alloggiati-link'}>
                {t(swiss ? 'compliance.checkout.done.next.guestNotificationLink' : 'compliance.checkout.done.next.alloggiatiLink')}
              </Link>
            </Button>
          )}
          {operations && cleaningLink && (
            <Button asChild variant="outline" className={button}>
              <Link to={cleaningLink.to} data-testid="checkout-done-cleaning">{cleaningLink.label}</Link>
            </Button>
          )}
          <Button asChild variant={phone ? 'outline' : 'ghost'} className={button}>
            <Link to={`/app/short-rent/bookings/${bookingId}`} data-testid="wizard-done-primary">{t('compliance.checkout.backToBooking')}</Link>
          </Button>
        </div>
      </div>
    </InfoCard>
  );
}
