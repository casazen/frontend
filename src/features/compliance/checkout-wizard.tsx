import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { ArrowLeft, CalendarDays, CheckCircle2, Loader2, Search, TriangleAlert, type LucideIcon } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { Breadcrumb } from '@/components/shared/breadcrumb';
import { GUIDED_BUTTON } from '@/components/shared/wizard/guided-button';
import { useOptionalWizard } from '@/components/shared/wizard/wizard-context';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { WizardSummary } from '@/components/shared/wizard/wizard-summary';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useBooking } from '@/queries/use-bookings';
import {
  useCheckoutWizard,
  useCompleteCheckoutWizard,
  useConfirmPropertyReady,
  useRegisterArrivalAndStartCheckout,
  useSaveCheckoutProgress,
  useStartCheckoutWizard,
} from '@/features/compliance/use-compliance';
import { GuestDataNotice } from '@/features/bookings/components/guest-data-notice';
import { guestDataCompletionPath, hasStayStarted } from '@/features/bookings/lib/stay-actions';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import {
  CHECKOUT_WIZARD_STEPS,
  type CheckoutWizardCompleteResult,
  type CheckoutWizardState,
  type CheckoutWizardStepId,
} from '@/types/compliance.types';
import {
  answersFromState,
  checkoutStepSchemas,
  completeCommand,
  progressCommand,
  stepFromState,
  type CheckoutAnswers,
} from './checkout-wizard-model';
import {
  AlloggiatiStep,
  CleaningStep,
  PropertyReadyStep,
  StaySummaryStep,
  SwissNotificationStep,
  TouristTaxStep,
} from './components/checkout-wizard-steps';
import { CheckoutDone } from './components/checkout-wizard-done';
import { CheckoutGuestDataSubflow } from './components/checkout-guest-data-subflow';
import { channelManagerLinked } from './lib/checkout-result';

/**
 * Check-out of a stay (CO-08, CO-17, A5-24). The wizard is opened (`checkout-wizard/start`, same rules as
 * `POST /bookings/:id/check-out`) and has 5 steps: stay summary and departure, Alloggiati Web, cleaning request to a
 * supplier (or skip), tourist tax collected, property ready. It is a `WizardShell`: the step is in the address
 * (`?step=`), each step is checked before the next one opens, and the answers are kept as a draft in the session, so a
 * reload gives back what was typed. The answers are also saved on the server as the host lands on another step, so the
 * wizard resumes where it was, on the web or in the app. When the host never registered the arrival of a confirmed
 * booking the page offers "Registra arrivo e procedi" instead of a 409 dead end. When the stay is closed the wizard says
 * "What happens now"; after that the page shows what was declared and lets the host declare the property ready.
 *
 * There is no way out of the open wizard but "Save and exit" (E08/F04/US01, NF-45, NF-02): the guests' data that Alloggiati Web needs are completed in a
 * panel over the wizard, in the Alloggiati step and in the card of the arrival that was never registered, and the panel gives back the same step with its
 * answers. The pages that are not the wizard (the booking that cannot be loaded, the stay already closed, the check-out not available) keep their way back.
 */
export function CheckoutWizardPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const bookingId = id!;
  const compliance = useCommercialModule('compliance');
  const identification = useCommercialModule('identification');
  const canEditGuestData = compliance && identification;

  const { data: booking, isLoading: bookingLoading, isError: bookingError } = useBooking(bookingId);
  const arrivalRegistered = booking?.status === 'CheckedIn';
  const start = useStartCheckoutWizard(bookingId, arrivalRegistered);
  const registerArrival = useRegisterArrivalAndStartCheckout(bookingId);
  // Set when the host closes the stay in this visit: the booking becomes "checked out" at once, and the confirmation
  // "What happens now" must stay on screen instead of giving way to the summary of a closed stay.
  const [closedHere, setClosedHere] = useState<CheckoutWizardCompleteResult | null>(null);
  // The panel that completes the guests' data from the card of the arrival that was never registered (the one of the Alloggiati step is the wizard's own).
  const [guestDataOpen, setGuestDataOpen] = useState(false);
  const arrivalGuestData = useAlloggiatiStatus(bookingId, canEditGuestData && booking?.status === 'Confirmed');

  if (bookingLoading) {
    return <LoadingScreen message={t('compliance.checkout.loading')} />;
  }

  if (bookingError) {
    return (
      <AppShell>
        <PageState icon={TriangleAlert} danger title={t('compliance.checkout.loadError')} text={t('compliance.checkout.loadErrorHint')} testId="checkout-load-error">
          <Button asChild size="sm" variant="outline">
            <Link to="/app/short-rent/bookings">{t('compliance.checkout.backToBookings')}</Link>
          </Button>
        </PageState>
      </AppShell>
    );
  }

  if (!booking) {
    return (
      <AppShell>
        <PageState icon={Search} title={t('compliance.checkout.notFound')} />
      </AppShell>
    );
  }

  const guestName = `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback');
  const backToBooking = (
    <Button asChild>
      <Link to={`/app/short-rent/bookings/${bookingId}`}>{t('compliance.checkout.backToBooking')}</Link>
    </Button>
  );

  if (booking.status === 'CheckedOut' && !closedHere) {
    return (
      <AppShell>
        <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="checkout-wizard-page">
          <Breadcrumb />
          <CheckoutClosed bookingId={bookingId} />
          {backToBooking}
        </div>
      </AppShell>
    );
  }

  const arrivalMissing = booking.status === 'Confirmed' && hasStayStarted(booking);
  const wizardState = arrivalRegistered || closedHere !== null ? start.data : undefined;
  if (!closedHere && !arrivalRegistered && !arrivalMissing) {
    return (
      <AppShell>
        <PageState icon={CalendarDays} title={t('compliance.checkout.unavailable')} text={t('compliance.checkout.unavailableHint')} testId="checkout-unavailable">
          {backToBooking}
        </PageState>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="min-w-0 space-y-5" data-testid="checkout-wizard-page">
        <PageHeader
          title={t('compliance.checkout.title')}
          description={[
            booking.propertyName,
            `${formatStayDate(booking.checkInDate, i18n.language, { weekday: 'short', day: 'numeric' })} → ${formatStayDate(booking.checkOutDate, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })}`,
          ].filter(Boolean).join(' · ')}
          crumbs={[
            { label: t('nav.bookings'), to: BOOKINGS_PATH },
            { label: guestName, to: `${BOOKINGS_PATH}/${bookingId}` },
            { label: t('compliance.checkout.title') },
          ]}
        />

        {arrivalMissing && (
          <Card data-testid="checkout-arrival-missing">
            <CardHeader>
              <CardTitle>{t('compliance.checkout.arrivalMissingTitle')}</CardTitle>
              <CardDescription>{t('compliance.checkout.arrivalMissingHint', { guest: guestName })}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <GuestDataNotice bookingId={bookingId} inline onComplete={() => setGuestDataOpen(true)} busy={registerArrival.isPending} />
              {registerArrival.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {getProblemMessage(registerArrival.error, t) ?? t('compliance.checkout.startFailed')}
                </p>
              )}
              <Button
                data-testid="checkout-register-arrival"
                onClick={() => registerArrival.mutate()}
                disabled={registerArrival.isPending}
              >
                {registerArrival.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {registerArrival.isPending
                  ? t('compliance.checkout.registeringArrival')
                  : t('compliance.checkout.registerArrivalAndProceed')}
              </Button>
            </CardContent>
          </Card>
        )}
        {arrivalMissing && canEditGuestData && (
          <CheckoutGuestDataSubflow
            bookingId={bookingId}
            open={guestDataOpen}
            onOpenChange={setGuestDataOpen}
            description={isSwissNotification(arrivalGuestData.data?.guestNotification) ? t('compliance.checkout.guestData.descriptionSwiss') : undefined}
          />
        )}

        {arrivalRegistered && start.isLoading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="checkout-starting">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('compliance.checkout.starting')}
          </p>
        )}

        {arrivalRegistered && start.isError && (
          <div className="space-y-3" data-testid="checkout-start-error">
            <p role="alert" className="text-sm text-destructive">
              {getProblemMessage(start.error, t) ?? t('compliance.checkout.startFailed')}
            </p>
            <Button variant="outline" size="sm" onClick={() => void start.refetch()}>
              {t('compliance.checkout.retry')}
            </Button>
          </div>
        )}

        {wizardState && (
          <CheckoutWizardForm
            key={bookingId}
            bookingId={bookingId}
            guestName={guestName}
            state={wizardState}
            onClosed={setClosedHere}
            channelManager={channelManagerLinked(booking.octorateSync)}
          />
        )}

        {!closedHere && !wizardState && (
          <Button variant="ghost" asChild>
            <Link to={`/app/short-rent/bookings/${bookingId}`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('compliance.checkout.backToBooking')}
            </Link>
          </Button>
        )}
      </div>
    </AppShell>
  );
}

function PageState({ icon: Icon, title, text, danger = false, testId, children }: { icon: LucideIcon; title: string; text?: string; danger?: boolean; testId?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-5 py-12 text-center" data-testid={testId}>
      <span aria-hidden="true" className={cn('grid size-10 place-items-center rounded-md', danger ? 'bg-danger-soft text-danger-foreground' : 'bg-muted text-foreground/70')}><Icon className="size-4" /></span>
      <h2 className="font-semibold">{title}</h2>
      {text ? <p className="max-w-lg text-sm text-muted-foreground">{text}</p> : null}
      {children}
    </div>
  );
}

function CheckoutStepPanel({
  step,
  state,
  onCompleteGuestData,
  onOpenAlloggiati,
}: {
  step: CheckoutWizardStepId;
  state: CheckoutWizardState;
  onCompleteGuestData?: () => void;
  onOpenAlloggiati: (values: CheckoutAnswers) => void;
}) {
  const form = useFormContext<CheckoutAnswers>();
  const answers = useWatch({ control: form.control }) as CheckoutAnswers;
  const change = useCallback(
    (update: Partial<CheckoutAnswers>) => {
      for (const [name, value] of Object.entries(update) as Array<[keyof CheckoutAnswers, CheckoutAnswers[keyof CheckoutAnswers]]>) {
        form.setValue(name, value as never, { shouldDirty: true });
      }
    },
    [form]
  );

  switch (step) {
    case 'stay-summary':
      return <StaySummaryStep state={state} draft={answers} onChange={change} />;
    case 'alloggiati': {
      const kind = state.guestNotification?.kind;
      return isSwissNotification(kind) ? (
        <SwissNotificationStep state={state} kind={kind} onCompleteGuestData={onCompleteGuestData} />
      ) : (
        <AlloggiatiStep state={state} onCompleteGuestData={onCompleteGuestData} onOpenAlloggiati={() => onOpenAlloggiati(form.getValues())} />
      );
    }
    case 'cleaning':
      return <CleaningStep state={state} draft={answers} onChange={change} />;
    case 'tourist-tax':
      return <TouristTaxStep state={state} draft={answers} onChange={change} />;
    case 'property-ready':
      return (
        <>
          <PropertyReadyStep draft={answers} onChange={change} />
          <CheckoutSummary answers={answers} />
        </>
      );
  }
}

function CheckoutSummary({ answers }: { answers: CheckoutAnswers }) {
  const { t } = useTranslation();
  const operations = useCommercialModule('operations');
  const cleaning =
    answers.cleaningChoice === 'Request'
      ? t('compliance.checkout.summary.cleaningRequest')
      : answers.cleaningChoice === 'Skip'
        ? t('compliance.checkout.summary.cleaningSkip')
        : null;

  return (
    <section className="space-y-2" data-testid="checkout-summary">
      <h3 className="text-sm font-semibold">{t('compliance.checkout.summary.title')}</h3>
      <WizardSummary
        look="plain"
        items={[
          {
            id: 'departure',
            label: t('compliance.checkout.summary.departure'),
            value: answers.departureConfirmed ? t('compliance.checkout.summary.departureConfirmed') : null,
            stepId: 'stay-summary',
          },
          ...(operations ? [{ id: 'cleaning', label: t('compliance.checkout.summary.cleaning'), value: cleaning, stepId: 'cleaning' }] : []),
          {
            id: 'tourist-tax',
            label: t('compliance.checkout.summary.touristTax'),
            value: answers.touristTaxCollection ? t(`compliance.checkout.touristTax.collection.${answers.touristTaxCollection}`) : null,
            stepId: 'tourist-tax',
          },
        ]}
      />
    </section>
  );
}

interface SaveAndExitProps {
  bookingId: string;
  /** Saves the progress (the same call as the one that runs when the host lands on another step); it rejects when the server does not take it. */
  save: (values: CheckoutAnswers, step: CheckoutWizardStepId) => Promise<unknown>;
  /** A request of the wizard is on its way (a save, the closing of the stay): the button stays off until it has answered. */
  busy: boolean;
  onExiting: (exiting: boolean) => void;
}

function SaveAndExit({ bookingId, save, busy, onExiting }: SaveAndExitProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const phone = useMediaQuery(PHONE_QUERY);
  const { getValues } = useFormContext<CheckoutAnswers>();
  const stepId = useOptionalWizard()?.stepId;

  const saveAndExit = async () => {
    if (busy || !stepId) return;
    onExiting(true);
    try {
      await save(getValues(), stepId as CheckoutWizardStepId);
    } catch {
      onExiting(false);
      return;
    }
    navigate(`/app/short-rent/bookings/${bookingId}`);
  };

  return (
    <Button
      type="button"
      variant={phone ? 'outline' : 'ghost'}
      className={GUIDED_BUTTON}
      disabled={busy}
      loading={busy}
      onClick={() => void saveAndExit()}
      data-testid="checkout-save-exit"
    >
      {t('compliance.checkout.saveAndExit')}
    </Button>
  );
}

function CheckoutWizardForm({
  bookingId,
  guestName,
  state,
  onClosed,
  channelManager,
}: {
  bookingId: string;
  guestName: string;
  state: CheckoutWizardState;
  onClosed: (result: CheckoutWizardCompleteResult) => void;
  channelManager: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const operations = useCommercialModule('operations');
  const compliance = useCommercialModule('compliance');
  const identification = useCommercialModule('identification');
  const answersForPlan = useCallback((values: CheckoutAnswers): CheckoutAnswers => operations
    ? values
    : { ...values, cleaningChoice: 'Skip', supplierOrgId: null }, [operations]);
  const saveProgress = useSaveCheckoutProgress(bookingId);
  const completeCheckout = useCompleteCheckoutWizard(bookingId);
  const { mutate: saveProgressNow, mutateAsync: saveProgressAsync } = saveProgress;
  // The panel that completes the guests' data, over the wizard (opened from the Alloggiati step): it is not a step, so the answers and the step stay as they are.
  const [guestDataOpen, setGuestDataOpen] = useState(false);
  // "Save and exit" is on its way: "Continue", the last button, "Back" and the list of steps take no press meanwhile (a second request of the same wizard would race the save).
  const [exiting, setExiting] = useState(false);
  // The same, for the changes of step that still get through (a link of the summary, the address): they save no progress while the host is leaving. A ref, because the
  // function that is called on a change of step must not read the state of an earlier render.
  const exitingRef = useRef(false);
  const onExiting = useCallback((value: boolean) => {
    exitingRef.current = value;
    setExiting(value);
  }, []);

  // Leaves for the Alloggiati tab only once the answers are saved: the wizard reopens on this step.
  const openAlloggiati = async (values: CheckoutAnswers) => {
    if (exitingRef.current) return;
    onExiting(true);
    try {
      await saveProgressAsync(progressCommand(answersForPlan(values), 'alloggiati'));
    } catch {
      onExiting(false);
      return;
    }
    navigate(guestDataCompletionPath(bookingId));
  };

  const swiss = isSwissNotification(state.guestNotification?.kind);
  // The step keeps its id `alloggiati` for a Swiss stay, so that a wizard saved on it resumes there; only its words change.
  const textsOf = (stepId: CheckoutWizardStepId) => (swiss && stepId === 'alloggiati' ? 'guestNotification' : stepId);
  const steps: WizardStep<CheckoutAnswers>[] = CHECKOUT_WIZARD_STEPS.filter(
    stepId => (operations || stepId !== 'cleaning') && (compliance || stepId !== 'alloggiati'),
  ).map((stepId) => ({
    id: stepId,
    label: t(`compliance.checkout.steps.${textsOf(stepId)}.label`),
    title: t(`compliance.checkout.steps.${textsOf(stepId)}.title`),
    purpose: t(`compliance.checkout.steps.${textsOf(stepId)}.hint`),
    schema: checkoutStepSchemas[stepId],
    nextDisabled: exiting,
    render: () => <CheckoutStepPanel step={stepId} state={state} onCompleteGuestData={identification ? () => setGuestDataOpen(true) : undefined} onOpenAlloggiati={(values) => void openAlloggiati(values)} />,
  }));

  /**
   * Lands on a step: the answers so far are saved, and the wizard reopens there, on the web or in the app. Not while "Save and exit" is saving the answers on the
   * step the host leaves from: a second save would race it, and the one that answers last would decide where the wizard reopens.
   */
  const onStepChange = useCallback(
    ({ to, values }: { to: string; values: CheckoutAnswers }) => {
      if (exitingRef.current) return;
      saveProgressNow(progressCommand(answersForPlan(values), to as CheckoutWizardStepId));
    },
    [saveProgressNow, answersForPlan]
  );

  return (
    <>
      <WizardShell<CheckoutAnswers, CheckoutWizardCompleteResult>
        id={`checkout-${bookingId}`}
        steps={steps}
        defaultValues={answersForPlan(answersFromState(state))}
        initialStepId={stepFromState(state)}
        finishLabel={t('compliance.checkout.complete')}
        finishFailedMessage={t('compliance.checkout.completeFailed')}
        onFinish={async (values) => {
          const result = await completeCheckout.mutateAsync(completeCommand(answersForPlan(values)));
          onClosed(result);
          return result;
        }}
        onStepChange={onStepChange}
        navigationDisabled={exiting}
        draft={{
          accept: (saved) =>
            CHECKOUT_WIZARD_STEPS.indexOf(saved.step as CheckoutWizardStepId) >= CHECKOUT_WIZARD_STEPS.indexOf(stepFromState(state)),
        }}
        renderDone={({ result }) =>
          result ? (
            <CheckoutDone bookingId={bookingId} guestName={guestName} result={result} channelManager={channelManager} />
          ) : (
            <Navigate to={{ search: '' }} replace />
          )
        }
        aboveFooter={
          saveProgress.isError ? (
            <p role="alert" className="text-sm text-destructive" data-testid="checkout-progress-error">
              {getProblemMessage(saveProgress.error, t) ?? t('compliance.checkout.progressSaveFailed')}
            </p>
          ) : undefined
        }
        look="checklist"
        exitAction={
          <SaveAndExit
            bookingId={bookingId}
            save={(values, step) => saveProgressAsync(progressCommand(answersForPlan(values), step))}
            busy={saveProgress.isPending || completeCheckout.isPending}
            onExiting={onExiting}
          />
        }
        testIds={{
          root: 'checkout-wizard-form',
          back: 'checkout-step-back',
          next: 'checkout-step-next',
          finish: 'checkout-complete-button',
          finishError: 'checkout-complete-error',
        }}
      />
      <CheckoutGuestDataSubflow
        bookingId={bookingId}
        open={identification && compliance && guestDataOpen}
        onOpenChange={setGuestDataOpen}
        description={swiss ? t('compliance.checkout.guestData.descriptionSwiss') : undefined}
      />
    </>
  );
}

function CheckoutClosed({ bookingId }: { bookingId: string }) {
  const { t, i18n } = useTranslation();
  const wizard = useCheckoutWizard(bookingId);
  const confirmReady = useConfirmPropertyReady(bookingId);
  const [notes, setNotes] = useState('');
  const state = wizard.data;

  return (
    <Card data-testid="checkout-already-done">
      <CardHeader>
        <CardTitle>{t('compliance.checkout.alreadyDone')}</CardTitle>
        <CardDescription>{t('compliance.checkout.alreadyDoneHint')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {wizard.isLoading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('compliance.checkout.loading')}
          </p>
        )}
        {wizard.isError && (
          <div className="space-y-2" data-testid="checkout-closed-error">
            <p role="alert" className="text-sm text-destructive">
              {getProblemMessage(wizard.error, t) ?? t('compliance.checkout.closedLoadError')}
            </p>
            <Button variant="outline" size="sm" onClick={() => void wizard.refetch()}>
              {t('compliance.checkout.retry')}
            </Button>
          </div>
        )}
        {state && (
          <>
            <ul className="space-y-1 text-sm" data-testid="checkout-closed-summary">
              <li data-testid="checkout-closed-cleaning">
                {state.cleaning.requestId
                  ? t('compliance.checkout.closed.cleaningRequested')
                  : state.cleaning.choice === 'Skip'
                    ? t('compliance.checkout.closed.cleaningSkipped')
                    : t('compliance.checkout.closed.cleaningNone')}
              </li>
              <li data-testid="checkout-closed-tourist-tax">
                {state.touristTax.collection
                  ? [
                      t(`compliance.checkout.touristTax.collection.${state.touristTax.collection}`),
                      state.touristTax.notDueReason ? t(`compliance.checkout.touristTax.notDueReason.${state.touristTax.notDueReason}`) : null,
                    ].filter(Boolean).join(' · ')
                  : t('compliance.checkout.closed.touristTaxNotDeclared')}
              </li>
            </ul>
            {state.propertyReady.readyAt ? (
              <p className="flex items-center gap-2 text-sm text-green-700" data-testid="checkout-closed-property-ready">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {t('compliance.checkout.closed.propertyReady', {
                  date: formatRomeDateTime(state.propertyReady.readyAt, i18n.language),
                })}
              </p>
            ) : (
              <div className="space-y-3 rounded-md border p-4" data-testid="checkout-closed-property-not-ready">
                <p className="text-sm font-medium">{t('compliance.checkout.closed.propertyNotReady')}</p>
                <div className="space-y-2">
                  <Label htmlFor="checkout-ready-notes">{t('compliance.checkout.propertyReady.notes')}</Label>
                  <Textarea
                    id="checkout-ready-notes"
                    value={notes}
                    maxLength={1000}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                  />
                </div>
                <Button
                  type="button"
                  data-testid="checkout-confirm-property-ready"
                  disabled={confirmReady.isPending}
                  onClick={() => confirmReady.mutate(notes.trim() || null)}
                >
                  {confirmReady.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('compliance.checkout.closed.confirmReady')}
                </Button>
                {confirmReady.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {getProblemMessage(confirmReady.error, t) ?? t('compliance.checkout.propertyReadyFailed')}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
