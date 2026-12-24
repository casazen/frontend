import type { UseFormReturn } from 'react-hook-form';
import { useWatch } from 'react-hook-form';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { WizardSummary, type WizardSummaryItem } from '@/components/shared/wizard/wizard-summary';
import { documentLevelsOf } from '@/features/checkin/schemas/checkin.schema';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import type { CheckInWizardState } from '@/types/checkin-wizard.types';
import { formatTaxMoney } from '../../lib/tourist-tax-model';
import { settledTaxLabel, swissRulesOfState, taxCurrencyOf, taxOutlook, type CheckInWizardValues } from '../lib/checkin-wizard-model';

interface SendStepProps {
  bookingId: string;
  form: UseFormReturn<CheckInWizardValues>;
  state: CheckInWizardState;
}

type SendRoute = 'channelManager' | 'channelManagerNotConnected' | 'senderCasaZen' | 'senderManual' | 'swissTicino' | 'swissCanton' | 'notApplicable';

function sendRouteOf(state: CheckInWizardState): SendRoute {
  // The sender exists only for the Alloggiati Web communication of an Italian property: elsewhere nothing goes to Octorate, and a Swiss stay
  // owes the notification of its guests to the canton instead.
  if (isSwissNotification(state.guestNotification)) return state.guestNotification === 'Ticino' ? 'swissTicino' : 'swissCanton';
  if (!state.sender.applies) return 'notApplicable';
  const { alloggiatiSender } = state.sender;
  if (alloggiatiSender === 'ChannelManager') return state.octorate.mirrored ? 'channelManager' : 'channelManagerNotConnected';
  return alloggiatiSender === 'CasaZen' ? 'senderCasaZen' : 'senderManual';
}

/**
 * The summary before sending (NF-05): who stays, what is sent to Octorate and how, the tourist tax and the warnings, each block with an
 * "Edit" that goes back to its step. Nothing is sent by looking at it; the last button, "Confirm and send", does it. What leaves for
 * Octorate depends on the sender of the property: with the channel manager as sender, Octorate sends the data to the police; with CasaZen
 * or the host as sender nothing goes to Octorate. The host sends on the Alloggiati Web portal; with CasaZen as sender (the direct send, which is only on activation) CasaZen
 * transmits with a process of its own, not from this button, and the host reads the state in Compliance.
 */
export function SendStep({ bookingId, form, state }: SendStepProps) {
  const { t, i18n } = useTranslation();
  const guests = useWatch({ control: form.control, name: 'guests' });
  const taxQuery = useStayTouristTax(bookingId);
  const tax = taxQuery.isSuccess ? taxQuery.data : undefined;
  const outlook = taxOutlook(tax);
  const money = (amount: number) => formatTaxMoney(amount, taxCurrencyOf(tax), i18n.language.startsWith('en') ? 'en-GB' : 'it-IT');
  const route = sendRouteOf(state);
  const warnings = state.issues.filter((issue) => !issue.blocking).length;
  const blocking = state.issues.filter((issue) => issue.blocking).length;

  const names = guests
    .map((guest, index) => `${guest.firstName} ${guest.lastName}`.trim() || t('checkin.guestHeading', { index: index + 1 }))
    .join(', ');
  const levels = documentLevelsOf(guests, swissRulesOfState(state));
  const leaders = guests.filter((_, index) => levels[index] !== null);
  const withDocument = leaders.filter((guest) => guest.documentNumber.trim() !== '' || guest.documentNumberOnFile).length;

  const taxValue = (() => {
    if (taxQuery.isLoading) return t('checkin.wizard.loading');
    if (!tax) return t('checkin.wizard.send.tax.none');
    const settled = settledTaxLabel(tax);
    if (settled) return t(`checkin.wizard.tax.collection.state.${settled}`);
    if (tax.collection && tax.collection.refundDue > 0) {
      return t('checkin.wizard.tax.collection.refundDue', { amount: money(tax.collection.refundDue) });
    }
    if (tax.stale || (tax.collection && tax.collection.toCollect === 0 && outlook === 'toCollect')) return t('checkin.wizard.send.tax.notCalculable');
    switch (outlook) {
      case 'toCollect':
        return tax.collection && tax.collection.toCollect > 0
          ? t('checkin.wizard.send.tax.toCollect', { amount: money(tax.collection.toCollect) })
          : t('booking.taxReminder.calculated', { amount: money(tax.total ?? 0) });
      case 'collectedByChannel':
        return t('checkin.wizard.send.tax.channel', { amount: money(tax.total ?? 0) });
      case 'missingRate':
        return t(tax.switzerland ? 'checkin.wizard.send.tax.swissMissing' : 'checkin.wizard.send.tax.missingRate');
      case 'collectorNeeded':
        return t('checkin.wizard.send.tax.collectorNeeded');
      default:
        return t('checkin.wizard.send.tax.notCalculable');
    }
  })();

  const items: WizardSummaryItem[] = [
    {
      id: 'guests',
      label: t('checkin.wizard.send.guests'),
      value: t('checkin.wizard.send.guestsValue', { count: guests.length, names }),
      stepId: 'guests',
    },
    {
      id: 'documents',
      label: t('checkin.wizard.send.documents'),
      value: t('checkin.wizard.send.documentsValue', { done: withDocument, total: leaders.length }),
      stepId: 'documents',
    },
    { id: 'tax', label: t('checkin.wizard.send.tax.label'), value: taxValue, stepId: 'tax' },
    {
      id: 'warnings',
      label: t('checkin.wizard.send.warnings'),
      value: blocking > 0 ? t('checkin.wizard.send.blockingValue', { count: blocking }) : warnings > 0 ? t('checkin.wizard.send.warningsValue', { count: warnings }) : t('checkin.wizard.send.noWarnings'),
      stepId: 'checks',
    },
  ];

  return (
    <div className="space-y-5" data-testid="checkin-wizard-send">
      {blocking > 0 && (
        <Alert variant="danger" title={t('checkin.wizard.send.blockedTitle')} data-testid="checkin-wizard-send-blocked">
          {t('checkin.wizard.send.blockedText')}
        </Alert>
      )}
      <WizardSummary look="plain" items={items} />
      <section aria-labelledby="checkin-route-title" className="rounded-lg border bg-[var(--stone-50)]" data-testid="checkin-wizard-send-route" data-route={route}>
        <h3 id="checkin-route-title" className="border-b border-muted px-5 py-3.5 text-base font-semibold">{t('checkin.wizard.send.routeTitle')}</h3>
        <p className="flex items-start gap-2 px-5 py-4 text-[13px]">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">{t(`checkin.wizard.send.route.${route}.long`)}</span>
        </p>
      </section>
    </div>
  );
}
