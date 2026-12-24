import * as React from "react";
import { useSearchParams, type To } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Check, Ellipsis } from "lucide-react";
import {
  FormProvider,
  useForm,
  useWatch,
  type DefaultValues,
  type FieldErrors,
  type FieldValues,
  type Resolver,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodType } from "zod";
import { ChoiceLookContext } from "@/components/ui/choice-look";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { GUIDED_BUTTON } from "./guided-button";
import { Stepper } from "@/components/ui/stepper";
import { StepChips } from "./step-chips";
import { StepList } from "./step-list";
import { SaveIndicator } from "@/components/shared/save-indicator";
import { WizardConflictDialog } from "@/components/shared/wizard-conflict-dialog";
import { FROM_WIDE_QUERY, PHONE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useWizardDraft, type UseWizardDraft, type WizardDraftServer } from "@/hooks/use-wizard-draft";
import { translateValidationMessage } from "@/i18n/validation-message";
import { getProblemMessage } from "@/lib/api-errors";
import { formatRomeDateTime } from "@/lib/stay-dates";
import { useAppShell } from "@/components/layout/app-shell-context";
import { useUiStore } from "@/store/ui-store";
import { useWizardOpenFlag } from "@/store/use-wizard-open-flag";
import type { WizardDraft } from "@/lib/wizard-draft";
import { cn } from "@/lib/utils";
import { WizardContext, type WizardContextValue } from "./wizard-context";

const STEP_PARAM = "step";
export const WIZARD_DONE_STEP = "fatto";

export interface WizardStepContext<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;
  stepId: string;
  stepIndex: number;
  isLast: boolean;
  goTo: (stepId: string) => void;
}

export interface WizardStep<TValues extends FieldValues> {
  /** Stable name of the step: it is what `?step=` carries, so it can be linked to (`?step=cin`). */
  id: string;
  label: string;
  title: string;
  purpose?: string;
  headingAction?: React.ReactNode;
  optional?: boolean;
  schema?: ZodType<unknown, FieldValues>;
  nextLabel?: string;
  beforeNext?: (values: TValues) => void | Promise<void>;
  nextDisabled?: boolean;
  /** The step provides links or its own actions in place of the primary footer button. */
  hideNext?: boolean;
  render: (context: WizardStepContext<TValues>) => React.ReactNode;
}

export interface WizardTestIds {
  root: string;
  back: string;
  next: string;
  skip: string;
  finish: string;
  exit: string;
  finishError: string;
  errorSummary: string;
  draftBanner: string;
  draftResume: string;
  draftRestart: string;
  draftSaved: string;
}

const DEFAULT_TEST_IDS: WizardTestIds = {
  root: "wizard-shell",
  back: "wizard-back",
  next: "wizard-next",
  skip: "wizard-skip",
  finish: "wizard-finish",
  exit: "wizard-exit",
  finishError: "wizard-finish-error",
  errorSummary: "wizard-error-summary",
  draftBanner: "wizard-draft-banner",
  draftResume: "wizard-draft-resume",
  draftRestart: "wizard-draft-restart",
  draftSaved: "wizard-draft-saved",
};

export interface WizardShellProps<TValues extends FieldValues, TResult = void> {
  id: string;
  steps: ReadonlyArray<WizardStep<TValues>>;
  stepsFor?: (values: TValues) => ReadonlyArray<WizardStep<TValues>>;
  defaultValues: DefaultValues<TValues>;
  finishLabel: string;
  finishIcon?: React.ReactNode;
  onFinish: (values: TValues) => Promise<TResult> | TResult;
  /** Keep the current step and its draft when the submitted work still needs attention. */
  shouldFinish?: (result: TResult) => boolean;
  renderDone: (context: { result: TResult | undefined; values: TValues }) => React.ReactNode;
  initialStepId?: string;
  onStepChange?: (change: { from: string; to: string; values: TValues }) => void;
  /**
   * The automatic draft. On by default. `exclude` lists the fields that are never saved because they are sensitive (fiscal
   * code, documents, IBAN, e-mail of third parties): `["fiscalCode", "guests.*.documentNumber"]`. `accept` can refuse a draft when
   * the flow opens (a draft older than what the server already knows). `server` also keeps the draft on the server, to resume it on
   * another device (ADR-024): the wizard shows a spinner until the draft of the server is read, shows where the saving stands
   * (`SaveIndicator`) in place of the «Draft saved at» line, and asks which version to keep when two devices saved the same
   * draft (`WizardConflictDialog`). `false` turns it off.
   */
  draft?: false | { exclude?: readonly string[]; version?: number; accept?: (draft: WizardDraft) => boolean; server?: WizardDraftServer };
  onExit?: () => void;
  finishFailedMessage?: string;
  aboveFooter?: React.ReactNode;
  /** The way out of the flow at the start of the bar of the buttons, where a panel has no room for a second row. */
  footerStart?: React.ReactNode;
  /** The flow lives in a panel over a page: it never opens the side column, whatever the screen, and keeps its two buttons together at the end of the bar. */
  panel?: boolean;
  /**
   * Something to show under the bar of the buttons, in the form's reach (`useFormContext`, `useOptionalWizard`) but outside the form: the way out of a flow ("Save and
   * exit"). It follows the bar and is never put between the message of a refused finish and the bar: on a phone the page scrolls that message in, the toast comes up
   * over the room of the bar, and whatever sits between the two would push the buttons down into the toast; what follows the bar also keeps the bar clear of the
   * toast when the page is at its end.
   */
  belowFooter?: React.ReactNode;
  /**
   * The way between the steps is shut for now, because a request that must not meet the save of a change of step is on its way (the flow is leaving): "Back",
   * "Skip" and the steps of the list take no press. The main button has `nextDisabled` for the same. Default: open.
   */
  navigationDisabled?: boolean;
  /**
   * What stays on the right of a wide screen under the steps, in the form's reach: the answers given so far. Not drawn on a phone or a narrow
   * screen, where the last step has the summary.
   */
  aside?: (stepId: string) => React.ReactNode;
  /** `cards` draws the steps as chips over the card of the step, the buttons under it and `aside` in a column beside, from `lg`. */
  layout?: "page" | "cards";
  /**
   * `desk`: one card with the title on top, the steps on a line under it and choices that start with their radio.
   * `guided`: the steps on a line over the card, `aside` in a column beside it (under it below 1024 px) and the way out at the start of the bar.
   * `checklist`: like `guided`, with the steps as a list in a column of their own.
   * `steps`: the numbered steps on a line over one card that says the flow, the step and its number, with the ways out in the bar at its end;
   * on a phone the page is the step, and the bar has only `footerStart` and the main button (the step before is behind its number).
   */
  look?: "desk" | "guided" | "checklist" | "steps";
  /** In a `guided` flow the way out of the bar: by default a button that keeps the draft and calls `onExit`. */
  exitAction?: React.ReactNode;
  /** In a `guided` flow another action beside the way out; on a phone it stays behind «…». */
  moreAction?: React.ReactNode;
  /** The name of the flow, over the title of each step (`steps`). */
  flowName?: string;
  testIds?: Partial<WizardTestIds>;
  className?: string;
}

function resolveStepIndex(param: string | null, steps: ReadonlyArray<{ id: string }>): number {
  if (!param) return -1;
  const byId = steps.findIndex((step) => step.id === param);
  if (byId >= 0) return byId;
  if (/^\d{1,3}$/.test(param)) {
    const number = Number(param);
    if (number >= 1 && number <= steps.length) return number - 1;
  }
  return -1;
}

interface FieldProblem {
  path: string;
  message: string;
}

function collectProblems(errors: FieldErrors, prefix = ""): FieldProblem[] {
  const found: FieldProblem[] = [];
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== "object") continue;
    const path = prefix ? `${prefix}.${key}` : key;
    const entry = value as { message?: unknown } & Record<string, unknown>;
    if (typeof entry.message === "string" && entry.message) found.push({ path, message: entry.message });
    const children = Object.fromEntries(
      Object.entries(entry).filter(([childKey]) => !["ref", "type", "message", "types", "root"].includes(childKey))
    );
    found.push(...collectProblems(children as FieldErrors, path));
  }
  return found;
}

const TIME_ONLY: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };

// The buttons of a phone. They are a child of the column of the step, which on a phone holds the whole wizard (not of the form),
// so that they can stay in view for its whole length: a sticky box never leaves its container, and the form starts low on the
// screen. They stick right above the bottom bar and the home indicator of the phone, overlay only what scrolls beneath them,
// and the focus that goes to a field is scrolled in above them (`scroll-mb`). From `md` there is no bottom bar and they are the
// end of the form, as usual.
const FOOTER =
  "sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] z-10 border-t bg-card px-3 py-3 md:static md:z-auto sm:px-6";
// A name that does not fit goes to a second line instead of out of the screen (wide fonts, 360 px).
const BUTTON = "rounded-md h-auto min-h-11 min-w-0 whitespace-normal py-2 text-center leading-tight";
// On a phone the bar of the buttons stays at the bottom of the screen even when the step is short.
const PHONE_SCREEN = "max-md:flex max-md:min-h-[calc(100dvh-var(--header-height)-var(--bottom-nav-height)-var(--workspace-gutter)-env(safe-area-inset-bottom,0px))] max-md:flex-col";
const PHONE_COLUMN = "max-md:flex max-md:min-w-0 max-md:flex-1 max-md:flex-col";
const WIDE_COLUMNS = "grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-5";
const STEPS_COLUMN =
  "sticky top-[calc(var(--header-height)+1.5rem)] max-h-[calc(100dvh-var(--header-height)-3rem)] min-w-0 overflow-y-auto rounded-2xl border bg-card p-5 shadow-sm";

/**
 * A guided flow: the steps (a compact bar on a phone, a column beside the step from `2xl`), a title and a line of purpose for
 * each, validation step by step, an automatic draft, a summary and the final screen "What happens now". One focal point per
 * step: the title, the fields and one main button.
 *
 * It owns the form (react-hook-form), so the answers survive going back and forth, and the address (`?step=`), so the
 * browser's back button, a reload and a link to a step work. The address is not rewritten when the page opens.
 * Going forward needs the step to be valid (the focus goes to the first problem and it is announced); going back never
 * does; the last button checks all the steps and opens the first one that is not valid.
 *
 * Put it in a block that has a width of its own: `FOCUS_COLUMN` (`@/components/layout/page-columns`: `w-full`, as wide as the page,
 * from the left edge of the title above it), and not `mx-auto max-w-2xl` alone. In a flex column (the content of the shell is one)
 * a centered block takes the width of its content, and the buttons, which reach the edges of the screen on a phone, would stick
 * out of it. On a wide screen (`2xl`) the steps leave the bar above the title for a column of their own beside the step
 * (`Stepper orientation="vertical"`), so that the fields do not run across the whole screen. Under `2xl` nothing changes but
 * the width: the step is as wide as the page, with the bar of the steps above its title.
 *
 *     <WizardShell id="property-new" steps={steps} defaultValues={defaults} finishLabel={t("...")}
 *       onFinish={createProperty} renderDone={({ result }) => <WizardDone ... />} />
 */
export function WizardShell<TValues extends FieldValues, TResult = void>(props: WizardShellProps<TValues, TResult>) {
  const { id, draft: draftOption, testIds, className } = props;
  const draft = useWizardDraft(id, {
    enabled: draftOption !== false,
    exclude: draftOption ? draftOption.exclude : undefined,
    version: draftOption ? draftOption.version : undefined,
    accept: draftOption ? draftOption.accept : undefined,
    server: draftOption ? draftOption.server : undefined,
  });

  if (!draft.ready) {
    return (
      <div data-testid={testIds?.root ?? DEFAULT_TEST_IDS.root} aria-busy="true" className={cn("flex min-w-0 justify-center py-12", className)}>
        <Spinner size="lg" />
      </div>
    );
  }
  return <WizardShellBody {...props} draftState={draft} />;
}

function WizardShellBody<TValues extends FieldValues, TResult = void>({
  steps: stepsOfFlow,
  stepsFor,
  defaultValues,
  finishLabel,
  finishIcon,
  onFinish,
  shouldFinish,
  renderDone,
  initialStepId,
  onStepChange,
  draft: draftOption,
  onExit,
  finishFailedMessage,
  footerStart,
  panel = false,
  aboveFooter,
  belowFooter,
  navigationDisabled,
  aside,
  layout = "page",
  look,
  exitAction,
  moreAction,
  flowName,
  testIds,
  className,
  draftState: draft,
}: WizardShellProps<TValues, TResult> & { draftState: UseWizardDraft }) {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const ids = { ...DEFAULT_TEST_IDS, ...testIds };
  const titleId = React.useId();
  const formId = React.useId();
  const moreId = React.useId();

  const draftOn = draftOption !== false;
  const serverOn = draftOption ? Boolean(draftOption.server) : false;
  const [initialValues] = React.useState(
    () => ({ ...defaultValues, ...(draft.restored?.values ?? {}) }) as DefaultValues<TValues>
  );

  const stepRef = React.useRef<WizardStep<TValues> | null>(null);
  const stepIdRef = React.useRef("");
  const resolver = React.useCallback<Resolver<TValues>>(async (values, context, options) => {
    const schema = stepRef.current?.schema;
    if (!schema) return { values, errors: {} };
    return (zodResolver(schema) as unknown as Resolver<TValues>)(values, context, options);
  }, []);
  const form = useForm<TValues>({ defaultValues: initialValues, resolver, mode: "onTouched", shouldUnregister: false });
  const problems = collectProblems(form.formState.errors);
  const values = useWatch({ control: form.control, compute: (answers) => answers });
  const steps = React.useMemo(() => (stepsFor ? stepsFor(values as TValues) : stepsOfFlow), [stepsFor, stepsOfFlow, values]);

  const [openingStepId] = React.useState(() => (steps.some((s) => s.id === initialStepId) ? initialStepId : steps[0]?.id));
  const stepParam = searchParams.get(STEP_PARAM);
  const isDone = stepParam === WIZARD_DONE_STEP;
  const fromAddress = resolveStepIndex(stepParam, steps);
  const stepIndex = fromAddress >= 0 ? fromAddress : Math.max(0, steps.findIndex((s) => s.id === openingStepId));
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;
  const nextStep = isLast ? undefined : steps[stepIndex + 1];

  const [failedStepId, setFailedStepId] = React.useState<string | null>(null);
  const [focusRequest, setFocusRequest] = React.useState(0);

  // A layout effect: the resolver reads the step, and a press on Continua can come before the passive effects of the new step run.
  React.useLayoutEffect(() => {
    stepRef.current = step;
    stepIdRef.current = step.id;
  });

  React.useEffect(() => {
    if (failedStepId === step.id) void form.trigger();
  }, [values, failedStepId, step.id, form]);

  const [busy, setBusy] = React.useState(false);
  const [finishError, setFinishError] = React.useState<unknown>(null);
  const [result, setResult] = React.useState<{ value: TResult } | null>(null);
  const [bannerDismissed, setBannerDismissed] = React.useState(false);
  const handledFocusRequest = React.useRef(0);
  const revealProblemsOnArrival = React.useRef(false);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const summaryRef = React.useRef<HTMLDivElement>(null);
  const finishErrorRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLHeadingElement>(null);

  const goTo = React.useCallback(
    (stepId: string, replace = false) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set(STEP_PARAM, stepId);
          return next;
        },
        { replace }
      );
    },
    [setSearchParams]
  );
  const hrefFor = React.useCallback(
    (stepId: string): To => {
      const next = new URLSearchParams(searchParams);
      next.set(STEP_PARAM, stepId);
      return { search: `?${next.toString()}` };
    },
    [searchParams]
  );

  const setMobilePrimaryVisible = useUiStore((state) => state.setMobilePrimaryVisible);
  React.useEffect(() => {
    if (isDone) return undefined;
    setMobilePrimaryVisible(true);
    return () => setMobilePrimaryVisible(false);
  }, [isDone, setMobilePrimaryVisible]);

  useWizardOpenFlag();
  const phone = useMediaQuery(PHONE_QUERY);
  const [moreOpen, setMoreOpen] = React.useState(false);

  const viewKey = useAppShell()?.viewKey;
  const focusForms = useUiStore(state => Boolean(viewKey && state.workspaceViews[viewKey]?.focusForms));
  const wideScreen = useMediaQuery(FROM_WIDE_QUERY);
  const wide = wideScreen && !focusForms && !panel && look === undefined;

  const saveDraft = draft.save;
  React.useEffect(() => {
    const { unsubscribe } = form.watch((values, info) => {
      if (!info.name) return;
      if (draftOn) saveDraft({ step: stepIdRef.current, values: values as Record<string, unknown> });
    });
    return unsubscribe;
  }, [form, draftOn, saveDraft]);

  const flushDraft = draft.flush;
  const previousStepId = React.useRef(step.id);
  React.useEffect(() => {
    if (previousStepId.current === step.id) return;
    const from = previousStepId.current;
    previousStepId.current = step.id;
    if (isDone) return;
    const values = form.getValues();
    onStepChange?.({ from, to: step.id, values });
    saveDraft({ step: step.id, values: values as Record<string, unknown> });
    if (serverOn) flushDraft();
    form.clearErrors();
    titleRef.current?.focus();
    if (revealProblemsOnArrival.current) {
      revealProblemsOnArrival.current = false;
      void form.trigger().then((valid) => {
        if (!valid) {
          setFailedStepId(step.id);
          setFocusRequest((n) => n + 1);
        }
      });
    }
  }, [step.id, isDone, form, onStepChange, saveDraft, serverOn, flushDraft]);

  React.useEffect(() => {
    if (focusRequest === 0 || handledFocusRequest.current === focusRequest || problems.length === 0) return;
    handledFocusRequest.current = focusRequest;
    const firstInvalid = panelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? summaryRef.current)?.focus();
  }, [focusRequest, problems.length]);

  React.useEffect(() => {
    if (finishError) finishErrorRef.current?.focus();
  }, [finishError]);

  React.useEffect(() => {
    if (result && !isDone) goTo(WIZARD_DONE_STEP, true);
  }, [result, isDone, goTo]);

  const fail = () => {
    setFailedStepId(step.id);
    setFocusRequest((n) => n + 1);
  };

  const finish = async (values: TValues) => {
    for (const other of steps) {
      if (other.id === step.id || !other.schema) continue;
      if (!other.schema.safeParse(values).success) {
        revealProblemsOnArrival.current = true;
        goTo(other.id);
        return;
      }
    }
    const value = await onFinish(values);
    if (shouldFinish && !shouldFinish(value)) return;
    draft.clear();
    setResult({ value });
  };

  const advance = async () => {
    if (busy || step.hideNext) return;
    setBusy(true);
    setFinishError(null);
    try {
      if (!(await form.trigger())) {
        fail();
        return;
      }
      const values = form.getValues();
      await step.beforeNext?.(values);
      if (isLast) await finish(values);
      else if (nextStep) goTo(nextStep.id);
    } catch (error) {
      setFinishError(error);
    } finally {
      setBusy(false);
    }
  };

  const savedTime = (instant: number) => formatRomeDateTime(new Date(instant).toISOString(), i18n.language, TIME_ONLY);

  const context = React.useMemo<WizardContextValue>(
    () => ({
      stepId: step.id,
      stepIndex,
      steps: steps.map(({ id: stepId, label }) => ({ id: stepId, label })),
      hrefFor,
      goTo,
    }),
    [step.id, stepIndex, steps, hrefFor, goTo]
  );

  if (isDone) {
    return (
      <div data-testid={ids.root} data-step={WIZARD_DONE_STEP} className={cn("min-w-0", className)}>
        {renderDone({ result: result?.value, values: form.getValues() })}
      </div>
    );
  }

  const restoredStepIndex = draft.restored ? steps.findIndex((s) => s.id === draft.restored?.step) : -1;
  const showResume = Boolean(draft.restored) && !bannerDismissed && stepParam === null && restoredStepIndex > stepIndex;

  const restart = () => {
    draft.clear();
    form.reset(defaultValues);
    setBannerDismissed(true);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(STEP_PARAM);
        return next;
      },
      { replace: true }
    );
  };

  const takeTheirs = () => {
    const theirs = draft.takeTheirs();
    if (!theirs) return;
    form.reset({ ...defaultValues, ...theirs.values } as DefaultValues<TValues>);
    if (steps.some((s) => s.id === theirs.step)) goTo(theirs.step);
  };

  const showSummary = failedStepId === step.id && problems.length > 0;
  const finishMessage = finishError ? (getProblemMessage(finishError, t) ?? finishFailedMessage ?? t("wizard.errors.finishFailed")) : null;
  const stepperSteps = steps.map(({ id: stepId, label }) => ({ id: stepId, label }));
  const cards = layout === "cards";
  const selectStep = navigationDisabled ? undefined : (index: number) => goTo(steps[index].id);

  const desk = look === "desk";
  const line = look === "steps";
  const checklist = look === "checklist";
  const guided = look === "guided" || checklist;
  const single = steps.length === 1;
  const button = desk || guided ? cn(BUTTON, GUIDED_BUTTON) : line ? cn(BUTTON, "max-md:min-h-12 max-md:flex-1 max-md:basis-0 max-md:text-sm") : BUTTON;

  const wayOut = exitAction ?? (onExit ? (
    <Button
      type="button"
      variant={phone ? "outline" : "ghost"}
      data-testid={ids.exit}
      className={button}
      onClick={() => {
        if (draftOn) flushDraft();
        onExit();
      }}
    >
      {t(draftOn ? "wizard.saveExit" : "wizard.cancel")}
    </Button>
  ) : null);
  const behindMore = stepIndex > 0 ? wayOut : null;
  const hasMore = phone && Boolean(behindMore || moreAction);

  const saveLine = serverOn ? (
    <SaveIndicator status={draft.status} savedAt={draft.serverSavedAt} onRetry={draft.retry} data-testid={ids.draftSaved} />
  ) : draft.savedAt ? (
    <p role="status" data-testid={ids.draftSaved} className="text-xs text-muted-foreground">
      {t("wizard.draft.savedAt", { time: savedTime(draft.savedAt) })}
    </p>
  ) : null;

  const guidedFooter = (
    <FormProvider {...form}>
      <WizardContext.Provider value={context}>
        <div
          data-wizard-footer=""
          className={cn(FOOTER, "sm:px-4 max-md:-mx-4 max-md:px-4", checklist ? "max-md:mt-4 md:border-0 md:bg-transparent md:px-0 md:py-3.5" : "md:rounded-b-lg md:bg-[var(--stone-50)] md:px-[22px] md:py-3.5")}
        >
          {hasMore ? (
            <div id={moreId} hidden={!moreOpen} className="flex flex-col gap-2 pb-2 [&_button]:w-full [&_button]:flex-none">
              {behindMore}
              {moreAction}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {phone ? (stepIndex === 0 ? wayOut : null) : <>{wayOut}{moreAction}<div className="min-w-0 flex-1 px-2">{saveLine}</div></>}
            {!single && (!phone || stepIndex > 0) ? (
              <Button
                type="button"
                variant="outline"
                data-testid={ids.back}
                className={button}
                disabled={navigationDisabled || stepIndex === 0}
                onClick={() => goTo(steps[stepIndex - 1].id)}
              >
                {t("wizard.back")}
              </Button>
            ) : null}
            {step.optional && nextStep && (
              <Button type="button" variant="ghost" data-testid={ids.skip} className={button} disabled={navigationDisabled} onClick={() => goTo(nextStep.id)}>
                {t("wizard.skip")}
              </Button>
            )}
            {!step.hideNext && (
              <Button type="submit" form={formId} loading={busy} disabled={step.nextDisabled} data-testid={isLast ? ids.finish : ids.next} className={button}>
                {isLast ? finishIcon : null}
                {isLast ? finishLabel : (step.nextLabel ?? t("wizard.next"))}
              </Button>
            )}
            {hasMore ? (
              <Button type="button" variant="outline" className="h-12 w-14 shrink-0 px-0" aria-label={t("wizard.more")} aria-expanded={moreOpen} aria-controls={moreId} data-testid="wizard-more" onClick={() => setMoreOpen((open) => !open)}>
                <Ellipsis aria-hidden="true" className="size-4" />
              </Button>
            ) : null}
          </div>
          {phone && saveLine ? <div className="mt-2">{saveLine}</div> : null}
        </div>
      </WizardContext.Provider>
    </FormProvider>
  );

  const flow = (
    <div data-testid={ids.root} data-step={step.id} className={cn("min-w-0", cards ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : wide && WIDE_COLUMNS, guided && "grid items-start gap-x-5 gap-y-4", checklist ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : guided && aside && "lg:grid-cols-[minmax(0,1fr)_20rem]", line && PHONE_SCREEN, className)}>
      {checklist && !phone ? <StepList steps={steps.map(({ id: stepId, title }) => ({ id: stepId, label: title }))} current={stepIndex} onStepSelect={selectStep} /> : null}
      {checklist && phone ? <Stepper orientation="line" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} /> : null}
      {guided && !checklist && !single ? <Stepper orientation="inline" className="min-w-0 lg:col-span-full [&>p]:hidden" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} /> : null}
      <div className={cn((cards || guided) && "min-w-0", cards && "space-y-3", line && PHONE_COLUMN)}>
      {line && <Stepper orientation="line" numbersOnPhone className="mb-2.5 md:mb-5" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />}
      {cards && <StepChips steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />}
      <div data-guide="wizard" className={cn("min-w-0 text-card-foreground", desk || (guided && !checklist) ? "md:rounded-lg md:border md:bg-card" : line ? cn(PHONE_COLUMN, "md:overflow-hidden md:rounded-lg md:border md:bg-card") : !cards && !checklist && "rounded-lg border bg-card")}>
        <div className={checklist ? "rounded-lg border bg-card" : "contents"}>
        {showResume && draft.restored && (
          <Alert
            variant="info"
            className="m-3 sm:m-5"
            data-testid={ids.draftBanner}
            title={t("wizard.draft.resumeTitle", { time: savedTime(draft.restored.savedAt) })}
            action={
              <>
                <Button
                  type="button"
                  size="sm"
                  data-testid={ids.draftResume}
                  onClick={() => {
                    setBannerDismissed(true);
                    goTo(steps[restoredStepIndex].id);
                  }}
                >
                  {t("wizard.draft.resume", { number: restoredStepIndex + 1 })}
                </Button>
                <Button type="button" size="sm" variant="ghost" data-testid={ids.draftRestart} onClick={restart}>
                  {t("wizard.draft.restart")}
                </Button>
              </>
            }
          >
            {t("wizard.draft.resumeText", {
              current: restoredStepIndex + 1,
              total: steps.length,
              step: steps[restoredStepIndex].label,
            })}
          </Alert>
        )}

        {line ? (
          <div className="md:border-b md:border-muted md:px-5 md:py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
              <span className="max-md:hidden">{`${flowName ? `${flowName} · ` : ""}${t("ui.stepper.stepOf", { current: stepIndex + 1, total: steps.length })} · `}</span>
              {step.label}
            </p>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="mt-1 wrap-break-word text-xl font-semibold text-(--ink-800) outline-none max-md:sr-only">
              {step.title}
            </h2>
            {step.purpose ? <p className="mt-1 text-sm text-foreground/75 max-md:sr-only">{step.purpose}</p> : null}
          </div>
        ) : cards || guided ? null : desk ? (
          <div className="flex flex-col-reverse gap-3 md:flex-col md:pt-4 md:gap-4 md:px-5">
            <div className="flex items-center gap-3 md:-mx-5 md:border-b md:border-muted md:px-5 md:pb-4">
              <h2 id={titleId} ref={titleRef} tabIndex={-1} className="min-w-0 flex-1 wrap-break-word text-[22px] font-bold leading-snug tracking-tight outline-none md:text-base md:font-semibold md:tracking-normal">
                {step.title}
              </h2>
              {step.headingAction}
            </div>
            <Stepper orientation="line" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />
          </div>
        ) : panel ? (
          <Stepper orientation="inline" className="px-3 pt-4 sm:px-5" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />
        ) : focusForms ? (
          <details key={step.id} className="rounded-t-2xl border-b px-4 py-2">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-medium focus-visible:outline-ring">
              {t("ui.stepper.stepOf", { current: stepIndex + 1, total: steps.length })}
            </summary>
            <Stepper orientation="vertical" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />
          </details>
        ) : wide ? null : <Stepper className="rounded-t-2xl border-b bg-muted/45 px-3 py-3 sm:px-6 sm:py-4" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />}

        {line ? null : desk ? (
          step.purpose ? <p className="pb-3 pt-1 text-[13px] text-muted-foreground md:px-5 md:pb-4 md:pt-4">{step.purpose}</p> : <div className="h-4" />
        ) : guided ? (
          <div className={cn("min-w-0 space-y-1", checklist ? "px-4 pt-4 md:border-b md:border-muted md:px-5 md:pb-4" : "md:px-[22px] md:pt-[18px]")}>
            {checklist ? null : (
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {single ? flowName : <>{t("ui.stepper.stepOf", { current: stepIndex + 1, total: steps.length })} · {step.label}</>}
              </p>
            )}
            <div className="flex items-center gap-2">
              <h2 id={titleId} ref={titleRef} tabIndex={-1} className={cn("min-w-0 wrap-break-word font-semibold leading-snug outline-none", checklist ? "text-base" : "text-xl")}>
                {step.title}
              </h2>
              {step.headingAction}
            </div>
            {step.purpose && <p className="wrap-break-word text-sm text-muted-foreground">{step.purpose}</p>}
          </div>
        ) : <div className={cn("min-w-0", cards ? "space-y-1 rounded-t-lg border bg-card px-4 py-3.5 sm:px-5" : "space-y-2 px-3 pb-5 pt-6 sm:px-6 sm:pt-8")}>
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className={cn("break-words font-semibold outline-none", cards ? "text-base" : "text-2xl leading-tight tracking-tight sm:text-3xl")}>
              {step.title}
            </h2>
            {step.headingAction}
          </div>
          {step.purpose && <p className={cn("break-words text-muted-foreground", cards ? "text-sm" : "max-w-prose text-base leading-relaxed")}>{step.purpose}</p>}
        </div>}

        <FormProvider {...form}>
          <WizardContext.Provider value={context}>
            <form
              id={formId}
              noValidate
              aria-labelledby={titleId}
              className={cn("min-w-0 max-md:[&_[aria-invalid=true]]:scroll-mb-40", line ? "space-y-4 py-3 max-md:flex-1 md:px-5 md:py-4" : desk ? "space-y-4 pb-4 md:mx-5" : guided ? cn("space-y-4 pb-5 pt-4", checklist ? "px-4 md:px-5" : "md:px-[22px]") : cards ? "space-y-6 rounded-b-lg border border-t-0 bg-card p-4 sm:p-5" : "mx-3 space-y-6 pb-6 sm:mx-6")}
              onBlur={serverOn ? draft.onBlur : undefined}
              onSubmit={(event) => {
                event.preventDefault();
                void advance();
              }}
            >
              <div key={step.id} ref={panelRef} className={cn("cz-enter min-w-0", guided ? "space-y-4" : "space-y-6")}>
                {step.render({ form, stepId: step.id, stepIndex, isLast, goTo })}
              </div>

              <p key={focusRequest} role="status" className="sr-only">
                {showSummary ? t("wizard.errors.summary", { count: problems.length }) : null}
              </p>
              {showSummary && (
                <Alert
                  ref={summaryRef}
                  variant="danger"
                  role="group"
                  tabIndex={-1}
                  aria-label={t("wizard.errors.summary", { count: problems.length })}
                  data-testid={ids.errorSummary}
                  title={t("wizard.errors.summary", { count: problems.length })}
                  className="outline-none max-md:scroll-mb-40"
                >
                  <ul className="list-disc space-y-0.5 pl-5">
                    {problems.map((problem) => (
                      <li key={problem.path}>{translateValidationMessage(problem.message, t, i18n)}</li>
                    ))}
                  </ul>
                </Alert>
              )}
              {finishMessage && (
                <Alert ref={finishErrorRef} variant="danger" tabIndex={-1} data-testid={ids.finishError} className="outline-none max-md:scroll-mb-40">
                  {finishMessage}
                </Alert>
              )}
              {aboveFooter}
            </form>
          </WizardContext.Provider>
        </FormProvider>

        </div>

        {guided && phone && aside ? (
          <FormProvider {...form}>
            <WizardContext.Provider value={context}><div className="min-w-0 space-y-4 pb-5">{aside(step.id)}</div></WizardContext.Provider>
          </FormProvider>
        ) : null}

        {guided ? guidedFooter : (
        <div data-wizard-footer="" className={cn(FOOTER, desk && "max-md:-mx-4 max-md:px-4 md:border-t-0 md:px-5 md:pb-4 md:pt-0", line && "max-md:-mx-4 max-md:px-4 max-md:py-2 md:bg-background md:px-5", cards && "md:border-0 md:bg-transparent md:px-0 md:pb-0")}>
          <div className={cn("flex flex-wrap items-center gap-2", panel && "[&>:last-child]:md:ml-0 [&>:last-child]:md:flex-initial")}>
            {footerStart}
            {panel ? <span className="max-md:hidden md:flex-1" /> : null}
            {stepIndex > 0 ? (
              <Button
                type="button"
                variant="outline"
                data-testid={ids.back}
                className={cn(button, line && "ms-auto max-md:hidden")}
                disabled={navigationDisabled}
                onClick={() => goTo(steps[stepIndex - 1].id)}
              >
                {desk || line ? null : <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />}
                {t("wizard.back")}
              </Button>
            ) : onExit ? (
              <Button
                type="button"
                variant={cards || line ? "outline" : "ghost"}
                data-testid={ids.exit}
                className={cn(button, line && "ms-auto max-md:hidden", desk && "max-md:border max-md:border-(--stone-400) max-md:bg-card")}
                onClick={() => {
                  draft.clear();
                  onExit();
                }}
              >
                {t("wizard.cancel")}
              </Button>
            ) : null}
            <div className={cn("ml-auto flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2", desk && "max-md:contents", line && "max-md:contents md:ml-0 md:flex-none")}>
              {step.optional && nextStep && (
                <Button type="button" variant="ghost" data-testid={ids.skip} className={button} disabled={navigationDisabled} onClick={() => goTo(nextStep.id)}>
                  {t("wizard.skip")}
                </Button>
              )}
              {!step.hideNext && <Button
                type="submit"
                form={formId}
                loading={busy}
                disabled={step.nextDisabled}
                data-testid={isLast ? ids.finish : ids.next}
                className={cn(button, "grow px-5 sm:grow-0", desk && "max-md:basis-0 md:px-3", line && "max-md:basis-0 sm:grow-0 max-md:grow")}
                iconRight={desk || line ? undefined : isLast ? <Check /> : <ArrowRight />}
              >
                {isLast ? finishIcon : null}
                {isLast ? finishLabel : (step.nextLabel ?? (desk || line ? t("wizard.next") : t("wizard.continueTo", { step: nextStep?.label })))}
              </Button>}
            </div>
          </div>
          {serverOn ? (
            <SaveIndicator
              status={draft.status}
              savedAt={draft.serverSavedAt}
              onRetry={draft.retry}
              data-testid={ids.draftSaved}
              className="mt-2 md:text-right"
            />
          ) : (
            draft.savedAt && (
              <p role="status" data-testid={ids.draftSaved} className={line ? "sr-only" : "mt-2 text-xs text-muted-foreground md:text-right"}>
                {t("wizard.draft.savedAt", { time: savedTime(draft.savedAt) })}
              </p>
            )
          )}
        </div>
        )}

        {belowFooter ? (
          <FormProvider {...form}>
            <WizardContext.Provider value={context}><div className="px-3 pb-4 sm:px-6">{belowFooter}</div></WizardContext.Provider>
          </FormProvider>
        ) : null}
      </div>
      </div>

      {cards || (guided && !phone) ? (
        aside && (
          <FormProvider {...form}>
            <WizardContext.Provider value={context}><div className="min-w-0 space-y-4">{aside(step.id)}</div></WizardContext.Provider>
          </FormProvider>
        )
      ) : wide ? (
        <div className={STEPS_COLUMN}>
          <Stepper orientation="vertical" steps={stepperSteps} current={stepIndex} onStepSelect={selectStep} />
          {aside ? (
            <FormProvider {...form}>
              <WizardContext.Provider value={context}>{aside(step.id)}</WizardContext.Provider>
            </FormProvider>
          ) : null}
        </div>
      ) : null}

      {draft.conflict ? (
        <WizardConflictDialog
          open
          serverDraft={draft.conflict.serverDraft}
          serverVersion={draft.conflict.serverVersion}
          onKeepMine={draft.keepMine}
          onTakeTheirs={takeTheirs}
        />
      ) : null}
    </div>
  );
  return desk || guided ? <ChoiceLookContext.Provider value={guided ? "list" : "row"}>{flow}</ChoiceLookContext.Provider> : flow;
}
