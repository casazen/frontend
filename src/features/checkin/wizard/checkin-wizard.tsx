import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { useFormContext } from 'react-hook-form';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { PageHeader } from '@/components/layout/page-header';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { useOptionalWizard } from '@/components/shared/wizard/wizard-context';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { GUIDED_BUTTON } from '@/components/shared/wizard/guided-button';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { HelpTip } from '@/components/ui/help-tip';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { isSwissNotification } from '@/features/bookings/lib/swiss-stay-notice';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { asksSwissDocument } from '@/features/checkin/schemas/checkin.schema';
import { formatStayDate } from '@/lib/stay-dates';
import { useCheckInWizardState, useConfirmCheckIn, useMarkNoShow, useSaveCheckInGuests } from '@/queries/use-checkin-wizard';
import type { CheckInConfirmation, CheckInWizardState } from '@/types/checkin-wizard.types';
import {
  CHECKIN_NOT_READY_CODE,
  FOCUS_PARAM,
  documentsReadyToSave,
  documentsStepSchema,
  guestsSignature,
  guestsStepSchema,
  initialStepOf,
  statisticalFieldsOf,
  stepOfGuestField,
  swissRulesOfState,
  toGuestsSave,
  wizardValuesFromState,
  type CheckInWizardStepId,
  type CheckInWizardValues,
} from './lib/checkin-wizard-model';
import { applyGuestFieldProblems, guestFieldProblemsOf, type GuestFieldProblem } from './lib/guest-save-errors';
import { useHostCodeSource } from './lib/use-host-code-source';
import { CheckInGuestsAside } from './steps/checkin-guests-aside';
import { CheckInWizardDone } from './steps/checkin-wizard-done';
import { ChecksStep } from './steps/checks-step';
import { DocumentsStep } from './steps/documents-step';
import { GuestsStep } from './steps/guests-step';
import { SendStep } from './steps/send-step';
import { TaxStep } from './steps/tax-step';

function ApplyFieldProblems({ problems }: { problems: readonly GuestFieldProblem[] }) {
  const { setError } = useFormContext<CheckInWizardValues>();
  const stepId = useOptionalWizard()?.stepId;
  useEffect(() => {
    if (problems.length === 0) return undefined;
    let current = true;
    queueMicrotask(() => {
      if (current) applyGuestFieldProblems(problems, setError);
    });
    return () => {
      current = false;
    };
  }, [problems, setError, stepId]);
  return null;
}

interface SaveAndExitProps {
  onSaveAndExit: (values: CheckInWizardValues) => Promise<void>;
  busy: boolean;
}

function SaveAndExit({ onSaveAndExit, busy }: SaveAndExitProps) {
  const { t } = useTranslation();
  const { getValues } = useFormContext<CheckInWizardValues>();
  const phone = useMediaQuery(PHONE_QUERY);

  return (
    <Button
      type="button"
      variant={phone ? 'outline' : 'ghost'}
      className={GUIDED_BUTTON}
      loading={busy}
      onClick={() => void onSaveAndExit(getValues())}
      data-testid="checkin-wizard-save-exit"
    >
      {t('checkin.wizard.saveExit')}
    </Button>
  );
}

function StepHelp({ step, swiss = false }: { step: CheckInWizardStepId; swiss?: boolean }) {
  const { t } = useTranslation();
  return (
      <HelpTip title={t(`checkin.wizard.steps.${step}.title`)}>
        {t(swiss ? `checkin.wizard.steps.${step}.helpSwiss` : `checkin.wizard.steps.${step}.help`)}
      </HelpTip>
  );
}

interface NoShowActionProps {
  bookingId: string;
  returnPath: string;
  swiss: boolean;
  correctsArrival: boolean;
  refresh: () => Promise<boolean>;
}

function NoShowAction({ bookingId, returnPath, swiss, correctsArrival, refresh }: NoShowActionProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const noShow = useMarkNoShow(bookingId);
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const confirm = async () => {
    if (requiresRefresh) {
      setRefreshing(true);
      const refreshed = await refresh();
      setRefreshing(false);
      if (!refreshed) {
        setProblem(t('checkin.wizard.noShow.refreshFailed'));
        return;
      }
      setRequiresRefresh(false);
      setProblem(null);
      setOpen(false);
      return;
    }
    setProblem(null);
    try {
      await noShow.mutateAsync();
      setOpen(false);
      navigate(returnPath);
    } catch (error) {
      const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
      const status = getHttpStatus(error);
      setRequiresRefresh(status === 409 || status === 422);
      setProblem(code === 'booking_not_confirmed' ? t('checkin.wizard.noShow.unavailable')
        : getProblemMessage(error, t) ?? t('checkin.wizard.noShow.failed'));
    }
  };

  return (
    <>
      <Button type="button" variant="danger-outline" className={GUIDED_BUTTON} onClick={() => setOpen(true)} data-testid="checkin-wizard-no-show">
        {t('checkin.wizard.noShow.button')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (noShow.isPending || refreshing) return;
          setOpen(next);
          if (!next && !requiresRefresh) setProblem(null);
        }}
      >
        <DialogContent data-testid="checkin-wizard-no-show-dialog">
          <DialogHeader>
            <DialogTitle>{t('checkin.wizard.noShow.title')}</DialogTitle>
            <DialogDescription>{t('checkin.wizard.noShow.description')}</DialogDescription>
          </DialogHeader>
          <p aria-hidden="true" className="text-sm font-semibold">{t('checkin.wizard.noShow.consequences')}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm" aria-label={t('checkin.wizard.noShow.consequences')}>
            <li>{t(correctsArrival ? 'checkin.wizard.noShow.correctArrival' : 'checkin.wizard.noShow.consequenceMark')}</li>
            <li>{t(swiss ? 'checkin.wizard.noShow.consequencePoliceSwiss' : 'checkin.wizard.noShow.consequencePolice')}</li>
            <li>{t('checkin.wizard.noShow.consequenceLate')}</li>
          </ul>
          {problem && (
            <p role="alert" className="text-sm text-destructive" data-testid="checkin-wizard-no-show-problem">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={noShow.isPending || refreshing}>
              {t('checkin.wizard.noShow.cancel')}
            </Button>
            <Button type="button" variant={requiresRefresh ? 'default' : 'danger-outline'} onClick={() => void confirm()} loading={noShow.isPending || refreshing} data-testid="checkin-wizard-no-show-confirm">
              {t(requiresRefresh ? 'checkin.wizard.noShow.refresh' : 'checkin.wizard.noShow.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface CheckInWizardFormProps {
  bookingId: string;
  returnPath: string;
  state: CheckInWizardState;
  noShow?: ReactNode;
}

function CheckInWizardForm({ bookingId, state, returnPath, noShow }: CheckInWizardFormProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setSearchParams] = useSearchParams();
  const wizard = useCheckInWizardState(bookingId, true, false);
  const save = useSaveCheckInGuests(bookingId);
  const confirm = useConfirmCheckIn(bookingId);
  const source = useHostCodeSource(bookingId);

  const latest = wizard.data ?? state;
  const statisticalFields = useMemo(() => statisticalFieldsOf(state), [state]);
  const swiss = useMemo(() => swissRulesOfState(state), [state]);
  const [initialValues] = useState(() => wizardValuesFromState(state));
  // What the server holds, as the text of the request that saved it: a step saves only when the host changed something since.
  const [savedSignature, setSavedSignature] = useState(() =>
    state.guests.some((guest) => guest.saved) ? guestsSignature(initialValues, statisticalFields, swiss) : null);
  const [fieldProblems, setFieldProblems] = useState<GuestFieldProblem[]>([]);
  const [exitProblem, setExitProblem] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);

  const blocking = latest.issues.filter((issue) => issue.blocking).length;
  const warnings = latest.issues.length - blocking;
  const isUnchanged = (values: CheckInWizardValues) => guestsSignature(values, statisticalFields, swiss) === savedSignature;
  const hasChanges = (values: CheckInWizardValues) => guestsSignature(values, statisticalFields, swiss)
    !== (savedSignature ?? guestsSignature(initialValues, statisticalFields, swiss));

  const saveGuests = async (stepId: 'guests' | 'documents', values: CheckInWizardValues): Promise<void> => {
    if (isUnchanged(values)) return;
    if (stepId === 'guests' && !documentsReadyToSave(values, swiss)) return;
    setFieldProblems([]);
    try {
      await save.mutateAsync(toGuestsSave(values, statisticalFields, swiss));
      setSavedSignature(guestsSignature(values, statisticalFields, swiss));
    } catch (error) {
      const problems = guestFieldProblemsOf(error, values.guests.length, t('checkin.validation.invalidValue'));
      setFieldProblems(problems);
      const first = problems[0];
      if (first && stepOfGuestField(first.field) !== stepId) {
        setSearchParams((previous) => {
          const next = new URLSearchParams(previous);
          next.set('step', stepOfGuestField(first.field));
          next.set(FOCUS_PARAM, `guest-${first.guestIndex}-${first.field}`);
          return next;
        });
      }
      throw error;
    }
  };

  const saveAndExit = async (values: CheckInWizardValues): Promise<void> => {
    setExitProblem(null);
    if (hasChanges(values)) {
      const complete = guestsStepSchema(statisticalFields, swiss).safeParse(values).success && documentsReadyToSave(values, swiss);
      if (!complete) {
        setExitProblem(t('checkin.wizard.exitIncomplete'));
        return;
      }
      setExiting(true);
      try {
        await saveGuests('documents', values);
      } catch (error) {
        setExitProblem(getProblemMessage(error, t) ?? t('checkin.wizard.guests.saveFailed'));
        return;
      } finally {
        setExiting(false);
      }
    }
    navigate(returnPath);
  };

  const stepText = (id: CheckInWizardStepId) => ({
    label: t(`checkin.wizard.steps.${id}.label`),
    title: t(`checkin.wizard.steps.${id}.title`),
    purpose: t(`checkin.wizard.steps.${id}.purpose`),
    headingAction: <StepHelp step={id} swiss={id === 'guests' ? isSwissNotification(latest.guestNotification) : id === 'tax' && !!latest.tax?.switzerland} />,
  });

  const steps: WizardStep<CheckInWizardValues>[] = [
    {
      id: 'guests',
      ...stepText('guests'),
      schema: guestsStepSchema(statisticalFields, swiss),
      beforeNext: (values) => saveGuests('guests', values),
      render: ({ form }) => <GuestsStep bookingId={bookingId} form={form} />,
    },
    {
      id: 'documents',
      ...stepText('documents'),
      ...(asksSwissDocument(swiss) && { title: t('checkin.wizard.steps.documents.label'), purpose: t('checkin.swiss.documentIntro') }),
      schema: documentsStepSchema(isUnchanged, swiss),
      beforeNext: (values) => saveGuests('documents', values),
      render: ({ form }) => <DocumentsStep bookingId={bookingId} form={form} state={latest} source={source} />,
    },
    {
      id: 'checks',
      ...stepText('checks'),
      nextDisabled: blocking > 0,
      nextLabel: blocking === 0 && warnings > 0 ? t('checkin.wizard.checks.continueAnyway') : undefined,
      render: () => <ChecksStep state={latest} />,
    },
    {
      id: 'tax',
      ...stepText('tax'),
      render: ({ form }) => <TaxStep bookingId={bookingId} form={form} state={latest} />,
    },
    {
      id: 'send',
      ...stepText('send'),
      nextDisabled: blocking > 0,
      render: ({ form }) => <SendStep bookingId={bookingId} form={form} state={latest} />,
    },
  ];

  const onFinish = async (values: CheckInWizardValues): Promise<CheckInConfirmation> => {
    await saveGuests('documents', values);
    try {
      return await confirm.mutateAsync();
    } catch (error) {
      const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
      if (code === CHECKIN_NOT_READY_CODE) {
        void wizard.refetch();
        setSearchParams((previous) => {
          const next = new URLSearchParams(previous);
          next.set('step', 'checks');
          return next;
        });
      }
      throw error;
    }
  };

  return (
    <WizardShell<CheckInWizardValues, CheckInConfirmation>
      id={`checkin-${bookingId}`}
      steps={steps}
      defaultValues={initialValues}
      initialStepId={initialStepOf(state, params.get('resume') === '1' && !params.has(FOCUS_PARAM))}
      finishLabel={t('checkin.wizard.confirmAndSend')}
      finishFailedMessage={t('checkin.wizard.confirmFailed')}
      onFinish={onFinish}
      draft={false}
      renderDone={({ result, values }) => {
        if (!result) {
          const next = new URLSearchParams(params);
          next.delete('step');
          next.delete(FOCUS_PARAM);
          return <Navigate to={{ search: next.toString() }} replace />;
        }
        const first = values.guests[0];
        const guestName = `${first?.firstName ?? ''} ${first?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback');
        return <CheckInWizardDone bookingId={bookingId} guestName={guestName} result={result} returnPath={returnPath} />;
      }}
      look="guided"
      aside={() => <CheckInGuestsAside state={latest} />}
      exitAction={<SaveAndExit onSaveAndExit={saveAndExit} busy={exiting} />}
      moreAction={noShow}
      aboveFooter={
        <>
          <ApplyFieldProblems problems={fieldProblems} />
          {exitProblem && <Alert variant="danger" className="px-3.5 py-2.5" data-testid="checkin-wizard-save-exit-problem">{exitProblem}</Alert>}
        </>
      }
      testIds={{
        root: 'checkin-wizard-form',
        back: 'checkin-wizard-back',
        next: 'checkin-wizard-next',
        finish: 'checkin-wizard-confirm',
        finishError: 'checkin-wizard-error',
      }}
    />
  );
}

export function CheckInWizardPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const bookingId = id!;
  const [params] = useSearchParams();
  const returnPath = `${BOOKINGS_PATH}/${bookingId}${params.get('return') === 'documents' ? '?tab=guest' : ''}`;
  const stateQuery = useCheckInWizardState(bookingId);
  const state = stateQuery.data;
  // Old links from the submitted check-in card are not requests to edit or send.
  if (params.get('resume') === '1' && !params.has(FOCUS_PARAM) && state?.alloggiati.dataComplete) {
    return <Navigate to={returnPath} replace />;
  }

  if (stateQuery.isLoading) return <LoadingScreen message={t('checkin.wizard.loading')} />;

  if (!state) {
    const notFound = getHttpStatus(stateQuery.error) === 404;
    const Icon = notFound ? Search : TriangleAlert;
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-5 py-12 text-center" data-testid="checkin-wizard-load-error">
          <span aria-hidden="true" className={cn('grid size-10 place-items-center rounded-md', notFound ? 'bg-muted text-foreground/70' : 'bg-danger-soft text-danger-foreground')}><Icon className="size-4" /></span>
          <h2 className="font-semibold">{notFound ? t('checkin.wizard.notFound') : t('checkin.wizard.loadFailed')}</h2>
          <div className="flex flex-wrap justify-center gap-2">
            {!notFound && (
              <Button type="button" size="sm" variant="outline" onClick={() => void stateQuery.refetch()}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {t('checkin.wizard.retry')}
              </Button>
            )}
            <Button asChild size="sm" variant={notFound ? 'outline' : 'ghost'}>
              <Link to={BOOKINGS_PATH}>{t('checkin.wizard.toBookings')}</Link>
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  const toBooking = (
    <Button variant="ghost" asChild>
      <Link to={returnPath}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t('checkin.wizard.toBooking')}
      </Link>
    </Button>
  );

  const leader = state.guests[0];
  const crumbs = [
    { label: t('nav.bookings'), to: BOOKINGS_PATH },
    { label: `${leader?.firstName ?? ''} ${leader?.lastName ?? ''}`.trim() || t('checkin.wizard.toBooking'), to: `${BOOKINGS_PATH}/${bookingId}` },
    { label: t('checkin.wizard.title') },
  ];

  if (state.attendance === 'NoShow' || state.attendance === 'Inactive') {
    return (
      <AppShell>
        <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="checkin-wizard-page">
          <PageHeader title={t('checkin.wizard.title')} crumbs={crumbs} />
          <Card data-testid="checkin-wizard-not-expected">
            <CardHeader>
              <CardTitle>{t(`checkin.wizard.notExpected.${state.attendance}.title`)}</CardTitle>
              <CardDescription>{t(`checkin.wizard.notExpected.${state.attendance}.text`)}</CardDescription>
            </CardHeader>
            <CardContent>{toBooking}</CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const dates = `${formatStayDate(state.booking.checkIn, i18n.language, { weekday: 'short', day: 'numeric' })} → ${formatStayDate(state.booking.checkOut, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <AppShell>
      <div className="min-w-0 space-y-5" data-testid="checkin-wizard-page">
        <PageHeader
          title={t('checkin.wizard.title')}
          description={t('checkin.wizard.description', { property: state.booking.propertyName, dates })}
          crumbs={crumbs}
        />
        <CheckInWizardForm key={bookingId} bookingId={bookingId} state={state} returnPath={returnPath}
          noShow={stateQuery.isSuccess && state.capabilities.canMarkNoShow ? (
            <NoShowAction key={bookingId} bookingId={bookingId} returnPath={returnPath}
              swiss={isSwissNotification(state.guestNotification)} correctsArrival={state.attendance === 'Arrived'}
              refresh={async () => (await stateQuery.refetch()).isSuccess} />
          ) : undefined} />
      </div>
    </AppShell>
  );
}
