import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { completeCheckoutWizard, startCheckoutWizard } from '@/api/compliance.api';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Textarea } from '@/components/ui/textarea';
import { answersFromState, completeCommand } from '@/features/compliance/checkout-wizard-model';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { formatMoney } from '@/lib/money-format';
import { TOURIST_TAX_COLLECTIONS, type CheckoutWizardState } from '@/types/compliance.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelChoices, PanelNote } from '../panel-parts';

const ARRIVAL_MISSING = 'booking_arrival_not_registered';

export default function CheckOutPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const bookingId = item.bookingId ?? '';
  const [registerArrival, setRegisterArrival] = useState(false);
  const wizard = useQuery({
    queryKey: ['today-panels', 'check-out', bookingId, registerArrival],
    queryFn: () => startCheckoutWizard(bookingId, registerArrival ? { registerArrival } : {}),
    gcTime: 0, staleTime: Infinity, retry: false, refetchOnWindowFocus: false,
  });
  if (wizard.data) return <CheckOutForm state={wizard.data} />;
  const code = isAxiosError(wizard.error) ? getProblemCode(wizard.error.response?.data) : undefined;
  if (code === ARRIVAL_MISSING && !registerArrival) {
    return (
      <PanelFrame submitLabel={t('panels.guests.checkOut.registerArrival')} onSubmit={() => setRegisterArrival(true)}>
        <PanelNote tone="warn">{t('panels.guests.checkOut.arrivalMissing')}</PanelNote>
      </PanelFrame>
    );
  }
  return <PanelFrame loading={wizard.isPending} failed={wizard.isError && { error: getProblemMessage(wizard.error, t), onRetry: () => void wizard.refetch() }} />;
}

function CheckOutForm({ state }: { state: CheckoutWizardState }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const [answers, setAnswers] = useState(() => answersFromState(state));
  const { guestName, propertyName } = state.stay;
  const { recordedAmount, currency } = state.touristTax;

  const close = () => void action.run(async () => {
    const result = await completeCheckoutWizard(state.bookingId, completeCommand({ ...answers, cleaningChoice: answers.cleaningChoice ?? 'Skip' }));
    return {
      title: t('panels.guests.checkOut.done', { name: guestName }),
      body: t(result.propertyReady ? 'panels.guests.checkOut.doneReady' : 'panels.guests.checkOut.doneNotReady', { property: propertyName }),
    };
  });

  return (
    <PanelFrame action={action} submitLabel={t('panels.guests.checkOut.submit')} onSubmit={close}>
      <PanelCheck needed={!answers.departureConfirmed} title={t('panels.guests.checkOut.left')} checked={answers.departureConfirmed}
        onChange={(event) => setAnswers({ ...answers, departureConfirmed: event.target.checked })} />
      <PanelChoices needed={answers.touristTaxCollection === null}
        legend={recordedAmount == null ? t('panels.guests.checkOut.taxUnknown') : t('panels.guests.checkOut.tax', { amount: formatMoney(recordedAmount, currency, i18n.language, t) })}>
        {TOURIST_TAX_COLLECTIONS.map((value) => (
          <ChoiceCard key={value} name="tourist-tax" value={value} title={t(`compliance.checkout.touristTax.collection.${value}`)} checked={answers.touristTaxCollection === value}
            onChange={() => setAnswers({ ...answers, touristTaxCollection: value })} />
        ))}
      </PanelChoices>
      {answers.touristTaxCollection === 'NotCollected' ? <PanelNote>{t('compliance.checkout.touristTax.notCollectedHint')}</PanelNote> : null}
      <PanelChoices needed={answers.propertyReady === null} legend={t('panels.guests.checkOut.ready')}>
        <ChoiceCard name="property-ready" value="no" title={t('compliance.checkout.propertyReady.no')} description={t('panels.guests.checkOut.notReadyHint')} checked={answers.propertyReady === false}
          onChange={() => setAnswers({ ...answers, propertyReady: false })} />
        <ChoiceCard name="property-ready" value="yes" title={t('compliance.checkout.propertyReady.yes')} checked={answers.propertyReady === true}
          onChange={() => setAnswers({ ...answers, propertyReady: true })} />
      </PanelChoices>
      {answers.propertyReady !== null ? (
        <PanelField label={t('panels.guests.propertyNotes')} optional>
          <Textarea rows={2} value={answers.propertyNotes} onChange={(event) => setAnswers({ ...answers, propertyNotes: event.target.value })} />
        </PanelField>
      ) : null}
    </PanelFrame>
  );
}
