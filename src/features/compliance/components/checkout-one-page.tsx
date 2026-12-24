import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { AlertTriangle } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { WizardSummary } from '@/components/shared/wizard/wizard-summary';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import { formatTaxMoney } from '@/features/checkin/lib/tourist-tax-model';
import { taxCurrencyOf } from '@/features/checkin/wizard/lib/checkin-wizard-model';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { formatRomeDateTime, formatStayDate, parseStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import type { CheckoutCleaningProposal, CheckoutWizardState, TouristTaxCollection } from '@/types/compliance.types';
import { DEFAULT_CLEANING_CATEGORY, type CheckoutAnswers } from '../checkout-wizard-model';
import {
  AlloggiatiStep,
  CleaningExistingRequests,
  CleaningNotes,
  CleaningRequestFields,
  StayFacts,
  SwissNotificationStep,
  TouristTaxFacts,
  TouristTaxReason,
} from './checkout-wizard-steps';

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' };
const NUMERIC_DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

const TAX_ORDER: readonly TouristTaxCollection[] = ['CollectedAtProperty', 'NotCollected', 'CollectedOnline', 'NotDue'];

/** The words of each answer on the tax, written out so that a missing translation is found by a test. */
const TAX_LABEL_KEYS: Readonly<Record<TouristTaxCollection, string>> = {
  CollectedAtProperty: 'compliance.checkout.onePage.tax.CollectedAtProperty',
  NotCollected: 'compliance.checkout.onePage.tax.NotCollected',
  CollectedOnline: 'compliance.checkout.onePage.tax.CollectedOnline',
  NotDue: 'compliance.checkout.onePage.tax.NotDue',
};

function dayAndTime(instant: string, locale: string, t: TFunction): string {
  return t('compliance.checkout.onePage.dayAtTime', { day: formatRomeDateTime(instant, locale, DAY), time: formatRomeDateTime(instant, locale, TIME) });
}

function proposalFacts(proposal: CheckoutCleaningProposal, locale: string, t: TFunction): string {
  const start = proposal.startsAt;
  return [
    start
      ? romeDateOf(start) === todayInRome()
        ? t('compliance.checkout.onePage.cleaning.today', { time: formatRomeDateTime(start, locale, TIME) })
        : dayAndTime(start, locale, t)
      : t('compliance.checkout.onePage.cleaning.timeToAgree'),
    proposal.price === null ? t('compliance.checkout.onePage.cleaning.priceToAgree') : formatCurrency(proposal.price, proposal.currency),
    proposal.chargedToOwner ? t('compliance.checkout.onePage.cleaning.chargedToOwner') : null,
  ].filter(Boolean).join(' · ');
}

function useAnswers() {
  const form = useFormContext<CheckoutAnswers>();
  const answers = useWatch({ control: form.control }) as CheckoutAnswers;
  const change = (update: Partial<CheckoutAnswers>) => {
    for (const [name, value] of Object.entries(update) as Array<[keyof CheckoutAnswers, CheckoutAnswers[keyof CheckoutAnswers]]>) {
      form.setValue(name, value as never, { shouldDirty: true });
    }
  };
  return { form, answers, change };
}

/** The three questions of the check-out (departure, cleaning, tourist tax) on one page. */
export function CheckoutOnePageFields({ state, onDeparture }: { state: CheckoutWizardState; onDeparture: (values: CheckoutAnswers) => void }) {
  const { t, i18n } = useTranslation();
  const operations = useCommercialModule('operations');
  const { form, answers, change } = useAnswers();
  const locale = i18n.language;
  const registeredAt = answers.departureConfirmed ? state.stay.departureRegisteredAt : null;
  const proposal = state.cleaning.proposal ?? null;
  const requesting = answers.cleaningChoice === 'Request';
  const usual = requesting && proposal !== null && answers.supplierOrgId === proposal.supplierOrgId && answers.serviceCategory === DEFAULT_CLEANING_CATEGORY;

  return (
    <div className="flex flex-col gap-4 [&_legend]:font-semibold">
      <ChoiceGroup legend={t('compliance.checkout.summary.departure')} legendVisible>
        <ChoiceCard
          type="checkbox"
          data-testid="checkout-confirm-departure"
          title={t('compliance.checkout.summary.departureConfirmed')}
          description={registeredAt
            ? dayAndTime(registeredAt, locale, t)
            : t('compliance.checkout.onePage.departurePlanned', { day: formatStayDate(parseStayDate(state.stay.checkOutDate), locale, DAY) })}
          checked={answers.departureConfirmed}
          onChange={(event) => {
            change({ departureConfirmed: event.target.checked });
            onDeparture(form.getValues());
          }}
        />
      </ChoiceGroup>

      {operations && (
        <div className="flex flex-col gap-3">
          <ChoiceGroup legend={t('compliance.checkout.summary.cleaning')} legendVisible>
            {proposal && (
              <ChoiceCard
                name="checkout-cleaning"
                data-testid="checkout-cleaning-usual"
                title={t('compliance.checkout.onePage.cleaning.usual', { supplier: proposal.supplierName })}
                description={proposalFacts(proposal, locale, t)}
                checked={usual}
                onChange={() => change({ cleaningChoice: 'Request', supplierOrgId: proposal.supplierOrgId, serviceCategory: DEFAULT_CLEANING_CATEGORY })}
              />
            )}
            <ChoiceCard
              name="checkout-cleaning"
              data-testid="checkout-cleaning-request"
              title={t(proposal ? 'compliance.checkout.onePage.cleaning.other' : 'compliance.checkout.onePage.cleaning.choose')}
              description={t('compliance.checkout.onePage.cleaning.chooseHint')}
              checked={requesting && !usual}
              onChange={() => change({ cleaningChoice: 'Request', supplierOrgId: null })}
            />
            <ChoiceCard
              name="checkout-cleaning"
              data-testid="checkout-cleaning-skip"
              title={t('compliance.checkout.onePage.cleaning.skip')}
              description={t('compliance.checkout.onePage.cleaning.skipHint')}
              checked={answers.cleaningChoice === 'Skip'}
              onChange={() => change({ cleaningChoice: 'Skip' })}
            />
          </ChoiceGroup>
          {usual ? <CleaningNotes draft={answers} onChange={change} /> : requesting ? <CleaningRequestFields state={state} draft={answers} onChange={change} /> : null}
          <CleaningExistingRequests bookingId={state.bookingId} hideEmpty />
        </div>
      )}

      <TouristTaxChoices state={state} answers={answers} change={change} />
    </div>
  );
}

function TouristTaxChoices({ state, answers, change }: { state: CheckoutWizardState; answers: CheckoutAnswers; change: (update: Partial<CheckoutAnswers>) => void }) {
  const { t, i18n } = useTranslation();
  const tax = useStayTouristTax(state.bookingId).data;
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'it-IT';
  const money = (amount: number) => formatTaxMoney(amount, taxCurrencyOf(tax), locale);
  const collected = tax?.collection && tax.collection.collectedAmount > 0 ? tax.collection : null;
  const collectedFacts = collected
    ? collected.collectedAt
      ? t('compliance.checkout.onePage.tax.collectedOn', { amount: money(collected.collectedAmount), date: formatRomeDateTime(collected.collectedAt, i18n.language, NUMERIC_DAY) })
      : money(collected.collectedAmount)
    : tax && tax.total != null && !tax.stale
      ? money(tax.total)
      : undefined;
  const paidOnline = state.touristTax.collectedWithOnlinePayment;
  const facts: Record<TouristTaxCollection, string | undefined> = {
    CollectedAtProperty: paidOnline ? undefined : collectedFacts,
    NotCollected: t('compliance.checkout.onePage.tax.notCollectedHint'),
    CollectedOnline: paidOnline ? t('compliance.checkout.touristTax.paidOnline') : t('compliance.checkout.onePage.tax.onlineHint'),
    NotDue: t('compliance.checkout.onePage.tax.notDueHint'),
  };

  return (
    <div className="flex flex-col gap-3">
      <ChoiceGroup legend={t('compliance.checkout.summary.touristTax')} legendVisible>
        {TAX_ORDER.map((collection) => (
          <ChoiceCard
            key={collection}
            name="checkout-tourist-tax"
            data-testid={`checkout-tourist-tax-${collection}`}
            title={t(TAX_LABEL_KEYS[collection])}
            description={facts[collection]}
            checked={answers.touristTaxCollection === collection}
            onChange={() => change({ touristTaxCollection: collection })}
          />
        ))}
      </ChoiceGroup>
      {answers.touristTaxCollection === 'NotDue' && <TouristTaxReason draft={answers} onChange={change} />}
      {answers.touristTaxCollection === 'NotCollected' && (
        <p className="flex items-start gap-2 text-sm text-warning-foreground" role="status">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t('compliance.checkout.touristTax.notCollectedHint')}
        </p>
      )}
      <TouristTaxFacts state={state} />
    </div>
  );
}

interface CheckoutOnePageAsideProps {
  state: CheckoutWizardState;
  onCompleteGuestData?: () => void;
  onOpenAlloggiati: (values: CheckoutAnswers) => void;
}

/** Beside the questions: the answers so far, the communication of the guests to the police and the facts of the stay, which the five steps show on their own. */
export function CheckoutOnePageAside({ state, onCompleteGuestData, onOpenAlloggiati }: CheckoutOnePageAsideProps) {
  const { t } = useTranslation();
  const operations = useCommercialModule('operations');
  const compliance = useCommercialModule('compliance');
  const { form, answers } = useAnswers();
  const kind = state.guestNotification?.kind;
  const swiss = isSwissNotification(kind);
  const cleaning = answers.cleaningChoice === 'Request'
    ? t('compliance.checkout.onePage.cleaning.toRequest')
    : answers.cleaningChoice === 'Skip'
      ? t('compliance.checkout.summary.cleaningSkip')
      : null;

  return (
    <>
      <InfoCard divided title={t('compliance.checkout.summary.title')} className="max-lg:hidden" data-testid="checkout-summary">
        <WizardSummary
          look="plain"
          items={[
            { id: 'departure', label: t('compliance.checkout.summary.departure'), value: answers.departureConfirmed ? t('compliance.checkout.summary.departureConfirmed') : null },
            ...(operations ? [{ id: 'cleaning', label: t('compliance.checkout.summary.cleaning'), value: cleaning }] : []),
            { id: 'tourist-tax', label: t('compliance.checkout.summary.touristTax'), value: answers.touristTaxCollection ? t(TAX_LABEL_KEYS[answers.touristTaxCollection]) : null },
          ]}
        />
      </InfoCard>
      {compliance && (
        <InfoCard divided title={t(swiss ? 'compliance.checkout.steps.guestNotification.title' : 'compliance.checkout.steps.alloggiati.title')}>
          {isSwissNotification(kind) ? (
            <SwissNotificationStep state={state} kind={kind} onCompleteGuestData={onCompleteGuestData} />
          ) : (
            <AlloggiatiStep state={state} onCompleteGuestData={onCompleteGuestData} onOpenAlloggiati={() => onOpenAlloggiati(form.getValues())} />
          )}
        </InfoCard>
      )}
      <InfoCard divided title={t('compliance.checkout.steps.stay-summary.title')}>
        <StayFacts state={state} />
      </InfoCard>
    </>
  );
}
