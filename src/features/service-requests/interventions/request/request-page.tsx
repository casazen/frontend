import { useCallback, useEffect, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { cn } from '@/lib/utils';
import { BOOKED_PARAM, INTERVENTIONS_PATH, NO_PROPERTY } from '../paths';
import { DirectServiceRequestPage } from './request-direct';
import { ServiceBookingPage } from './request-booking';
import { RequestDone, type RequestSent } from './request-done';
import { useSendRequest } from './request-send';
import { entryKey, useRequestSchemas, useRequestStart } from './request-start';
import {
  CHANNEL_PARAM,
  channelOf,
  isDirectRequest,
  openingStepFor,
  REQUEST_DRAFT_EXCLUDE,
  type RequestStepId,
  type RequestValues,
} from './request-model';
import { ChannelStep, CleaningBrief, PartnersStep, PropertyStep, ProposalsStep, ServiceStep, type ChangeChannel } from './request-pick-steps';
import { DetailsStep, ReviewStep } from './request-steps';

function ResumeRequest({ review, children }: { review?: boolean; children: ReactNode }) {
  const [, setSearch] = useSearchParams();
  const { getValues } = useFormContext<RequestValues>();
  const { propertyId, category, supplierOrgId, serviceId, startTime } = getValues();
  const missing = !propertyId ? 'property' : !category ? 'service' : !supplierOrgId ? 'proposals' : review && (!serviceId || !startTime) ? 'details' : null;
  useEffect(() => {
    if (!missing) return;
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      next.set('step', missing);
      return next;
    }, { replace: true, state: { requestResumed: true } });
  }, [setSearch, missing]);
  return missing ? null : children;
}

function RequestWizard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const { gate, start } = useRequestStart(search);
  const goToStep = (stepId: string) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      next.set('step', stepId);
      return next;
    });
  const { send, refusal, checkAfterFailure } = useSendRequest({ onProblem: (problem) => goToStep(problem.step) });
  const schemas = useRequestSchemas();
  const channel = channelOf(search);

  const changeChannel = useCallback<ChangeChannel>(
    (next, stepId) =>
      setSearch(
        (previous) => {
          const params = new URLSearchParams(previous);
          params.set(CHANNEL_PARAM, next);
          if (stepId) params.set('step', stepId);
          return params;
        },
        { replace: stepId === undefined },
      ),
    [setSearch],
  );

  if (!start) return gate;
  const { values, stay, propertyList, allowWithoutProperty } = start;

  const describe = (id: RequestStepId) => ({
    id,
    label: t(`requestWizard.steps.${id}.label`),
    title: t(`requestWizard.steps.${id}.title`),
    purpose: t(`requestWizard.steps.${id}.purpose`),
  });

  const property: WizardStep<RequestValues> = { ...describe('property'), schema: schemas.property, render: () => <PropertyStep /> };
  const who: WizardStep<RequestValues> = {
    ...describe('channel'),
    render: () => <ChannelStep channel={channel} explicit={search.has(CHANNEL_PARAM)} onChannel={changeChannel} />,
  };
  const service: WizardStep<RequestValues> = { ...describe('service'), schema: schemas.service, render: () => <ServiceStep channel={channel} /> };

  const steps: WizardStep<RequestValues>[] =
    channel === 'external'
      ? [property, who, service, { ...describe('partners'), render: ({ goTo }) => <PartnersStep goTo={goTo} /> }]
      : [
          property,
          who,
          service,
          { ...describe('proposals'), schema: schemas.proposals, render: ({ goTo }) => <><CleaningBrief /><ProposalsStep onChannel={changeChannel} goTo={goTo} /></> },
          { ...describe('details'), schema: schemas.details, render: ({ goTo }) => <ResumeRequest><DetailsStep goTo={goTo} linkedStay={stay} /></ResumeRequest> },
          { ...describe('review'), render: () => <ResumeRequest review><ReviewStep linkedStay={stay} /></ResumeRequest> },
        ];

  return (
    <WizardShell<RequestValues, RequestSent>
      id={entryKey(search)}
      steps={steps}
      defaultValues={values}
      look="desk"
      finishIcon={channel === 'external' ? undefined : <Send aria-hidden="true" className="size-4" />}
      initialStepId={openingStepFor(values, channel)}
      finishLabel={channel === 'external' ? t('requestWizard.finishExternal') : t('requestWizard.finish')}
      finishFailedMessage={refusal ?? t('requestWizard.errors.sendFailed')}
      aboveFooter={checkAfterFailure && (
        <Link to={checkAfterFailure} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
          {t('requestWizard.housekeeping.checkList')}
        </Link>
      )}
      onFinish={async (values) => {
        if (channel === 'external') return { kind: 'external' as const };
        const request = await send(values);
        return { kind: 'request' as const, request, supplierName: values.supplierName };
      }}
      draft={{
        exclude: REQUEST_DRAFT_EXCLUDE,
        version: 3,
        accept: (draft) =>
          !draft.values.propertyId ||
          (allowWithoutProperty && draft.values.propertyId === NO_PROPERTY) ||
          !!propertyList?.some(({ id }) => id === draft.values.propertyId),
      }}
      onExit={() => navigate(stay ? `/app/short-rent/bookings/${stay.id}` : INTERVENTIONS_PATH)}
      renderDone={({ result, values }) => <RequestDone sent={result} values={values} stayId={stay?.id} />}
      testIds={{
        root: 'request-wizard',
        back: 'request-back',
        next: 'request-next',
        finish: 'request-finish',
        exit: 'request-exit',
        finishError: 'request-finish-error',
      }}
    />
  );
}

/**
 * «Richiedi un intervento» (SR-08b), `/app/short-rent/interventions/request`: for which property, who to ask (a CasaZen supplier or an
 * external partner), what service, the proposals (the suppliers in the order of the ranking), the details (service, day and time, urgency,
 * notes) and a summary that says what the supplier will see. A request is for the house: a stay is only a link the host may add. The
 * request leaves when the last button is pressed, never before; slot taken, a supplier that is no longer available and the like bring
 * the host back to the step they are on, with the answers kept.
 *
 * `?propertyId=&bookingId=&type=&date=&supplierOrgId=` start it filled in (the entry points of the app use them) and open it on the first
 * step that is not answered; `?propertyId=none` is a request without a property; `?channel=external` asks for the partners; `?n=` starts a
 * new one («Fai un'altra richiesta»): the wizard stays done once it is, so the same address would show its confirmation again. With a
 * supplier and one of its services (`&supplierOrgId=&serviceId=`, the «Richiedi» of a service in the Marketplace) there is nothing to
 * choose: the page is the direct request of that service, and `?booked=` the payment of a prepaid service just booked.
 */
export function RequestInterventionPage() {
  const { t } = useTranslation();
  const [search] = useSearchParams();
  const booked = search.get(BOOKED_PARAM);
  if (booked) return <ServiceBookingPage requestId={booked} />;
  if (isDirectRequest(search)) return <DirectServiceRequestPage key={entryKey(search)} />;

  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="request-page">
      <div className="space-y-1">
        <PageCrumbs items={[{ label: t('interventions.title'), to: INTERVENTIONS_PATH }, { label: t('requestWizard.title') }]} />
        <DeskHeader title={t('requestWizard.title')} />
      </div>
      <RequestWizard key={entryKey(search)} />
    </div>
  );
}
