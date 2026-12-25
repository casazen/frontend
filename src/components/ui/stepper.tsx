import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface StepperStep {
  id: string;
  label: string;
}

export interface StepperProps {
  steps: StepperStep[];
  current: number;
  onStepSelect?: (index: number) => void;
  label?: string;
  /**
   * `line`: the steps on one line, joined by a dash; on a phone a bar for each step with its name under it.
   * `inline` is for a panel: the marks on one line joined by a dash, with only the current name written on a phone.
   */
  orientation?: "horizontal" | "vertical" | "line" | "inline";
  /** With `line`: a phone keeps the numbers and drops the names, in place of the bars. `named` keeps the names too, for a few short steps. */
  numbersOnPhone?: boolean | "named";
  className?: string;
}

type StepState = "done" | "current" | "todo";

const BAR: Record<StepState, string> = {
  done: "bg-primary",
  current: "bg-[linear-gradient(90deg,var(--color-primary)_50%,var(--color-muted)_50%)]",
  todo: "bg-muted",
};

const NUMBER: Record<StepState, string> = {
  done: "bg-primary/10 text-primary",
  current: "bg-primary text-primary-foreground",
  todo: "bg-background text-muted-foreground ring-1 ring-inset ring-border",
};

const INLINE_NUMBER: Record<StepState, string> = { ...NUMBER, done: "bg-(--ink-700) text-white" };

const LABEL: Record<StepState, string> = {
  done: "text-muted-foreground",
  current: "text-foreground",
  todo: "text-muted-foreground",
};

const LINE_BAR: Record<StepState, string> = { done: "bg-(--ink-800)", current: "bg-primary", todo: "bg-border" };
const LINE_NUMBER: Record<StepState, string> = {
  done: "border-(--ink-800) bg-(--ink-800) text-white",
  current: "border-primary bg-primary text-primary-foreground",
  todo: "border-(--stone-400) bg-card text-muted-foreground",
};
const LINE_LABEL: Record<StepState, string> = {
  done: "text-muted-foreground max-md:text-(--ink-800)",
  current: "font-semibold text-primary-text",
  todo: "text-muted-foreground",
};

const ITEM = "flex min-w-0 flex-1 flex-col gap-2 text-left";
const VERTICAL_ITEM = "flex min-w-0 flex-1 items-start gap-3 text-left";
const STEP_BUTTON =
  "group/step rounded-md ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 pointer-coarse:min-h-11";

function stateOf(position: number, current: number): StepState {
  if (position < current) return "done";
  return position === current ? "current" : "todo";
}

function StepMark({ state, position, tones = NUMBER }: { state: StepState; position: number; tones?: Record<StepState, string> }) {
  return (
    <span aria-hidden="true" className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", tones[state])}>
      {state === "done" ? <Check className="size-3.5" /> : position + 1}
    </span>
  );
}

/**
 * The steps of a flow (a wizard). On a phone it is one line, "Step 2 of 6", the name of the step and a bar; from `md` up
 * it shows every step with its state. The state is never only color: done steps have a check, and each step says "done",
 * "current step" or "to do" to screen readers; the current one is `aria-current="step"`. `orientation="vertical"` lists the
 * steps one under the other, for a column beside the content.
 */
export function Stepper({ steps, current, onStepSelect, label, orientation = "horizontal", numbersOnPhone = false, className }: StepperProps) {
  const { t } = useTranslation();
  if (steps.length === 0) return null;

  const index = Math.min(Math.max(Math.trunc(current) || 0, 0), steps.length - 1);
  const stepOf = t("ui.stepper.stepOf", { current: index + 1, total: steps.length });
  const stateTextOf = (state: StepState) =>
    state === "done" ? t("ui.stepper.done") : state === "current" ? t("ui.stepper.current") : t("ui.stepper.todo");

  if (orientation === "vertical") {
    return (
      <div className={className} data-orientation="vertical">
        <p className="border-b pb-3 text-sm font-semibold tracking-tight text-primary">{stepOf}</p>
        <ol aria-label={label ?? t("ui.stepper.label")} className="mt-4">
          {steps.map((step, position) => {
            const state = stateOf(position, index);
            const content = (
              <>
                <StepMark state={state} position={position} />
                <span className={cn("min-w-0 break-words py-0.5 text-sm font-semibold group-hover/step:underline", LABEL[state])}>
                  {step.label}
                  <span className="sr-only">{` (${stateTextOf(state)})`}</span>
                </span>
              </>
            );

            return (
              <li key={step.id} className="relative flex min-w-0 pb-6 last:pb-0">
                {position < steps.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className={cn("absolute bottom-1 left-3 top-7 w-0.5 -translate-x-1/2 rounded-full", state === "done" ? BAR.done : BAR.todo)}
                  />
                ) : null}
                {state === "done" && onStepSelect ? (
                  <button type="button" onClick={() => onStepSelect(position)} className={cn(VERTICAL_ITEM, STEP_BUTTON)}>
                    {content}
                  </button>
                ) : (
                  <div aria-current={state === "current" ? "step" : undefined} className={VERTICAL_ITEM}>
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (orientation === "line") {
    return (
      <ol aria-label={label ?? t("ui.stepper.label")} data-orientation="line" className={cn(numbersOnPhone ? "flex flex-wrap items-center gap-2" : "flex gap-1 md:flex-wrap md:items-center md:gap-2", className)}>
        {steps.map((step, position) => {
          const state = stateOf(position, index);
          const content = (
            <>
              <span aria-hidden="true" className={cn("h-0.75 w-full rounded-full md:hidden", numbersOnPhone && "hidden", LINE_BAR[state])} />
              <span aria-hidden="true" className={cn("size-6 shrink-0 place-items-center rounded-full border text-xs font-bold md:grid", numbersOnPhone ? "grid" : "hidden", LINE_NUMBER[state])}>
                {state === "done" ? <Check className="size-3" strokeWidth={3} /> : position + 1}
              </span>
              <span className={cn("group-hover/step:underline md:whitespace-nowrap", numbersOnPhone === "named" ? "whitespace-nowrap" : numbersOnPhone ? "max-md:sr-only" : "max-md:text-[11px] max-md:font-semibold max-md:leading-tight", LINE_LABEL[state])}>
                {step.label}
                <span className="sr-only">{` (${stateTextOf(state)})`}</span>
              </span>
            </>
          );
          const item = numbersOnPhone ? "flex items-center gap-2 text-left text-sm" : "flex w-full min-w-0 flex-col gap-1 text-left text-sm md:w-auto md:flex-row md:items-center md:gap-2";
          return (
            <li key={step.id} className={numbersOnPhone ? "flex items-center gap-2" : "flex min-w-0 flex-1 md:flex-none md:items-center md:gap-2"}>
              {state === "done" && onStepSelect ? (
                <button type="button" onClick={() => onStepSelect(position)} className={cn(item, STEP_BUTTON)}>{content}</button>
              ) : (
                <div aria-current={state === "current" ? "step" : undefined} className={item}>{content}</div>
              )}
              {position < steps.length - 1 && numbersOnPhone !== "named" ? <span aria-hidden="true" className={cn("h-px w-6 bg-border-strong md:block", !numbersOnPhone && "hidden")} /> : null}
            </li>
          );
        })}
      </ol>
    );
  }

  if (orientation === "inline") {
    return (
      <div className={className} data-orientation="inline">
        <ol aria-label={label ?? t("ui.stepper.label")} className="flex flex-wrap items-center gap-2">
          {steps.map((step, position) => {
            const state = stateOf(position, index);
            const content = (
              <>
                <StepMark state={state} position={position} tones={INLINE_NUMBER} />
                <span className={cn("text-sm max-md:sr-only", state === "current" ? "font-semibold text-(--terra-800)" : "text-(--stone-700) group-hover/step:underline")}>
                  {step.label}
                  <span className="sr-only">{` (${stateTextOf(state)})`}</span>
                </span>
              </>
            );
            return (
              <li key={step.id} className="flex items-center gap-2">
                {position > 0 ? <span aria-hidden="true" className="h-px w-2.5 bg-(--stone-300) md:w-6" /> : null}
                {state === "done" && onStepSelect ? (
                  <button type="button" onClick={() => onStepSelect(position)} className={cn("flex items-center gap-2", STEP_BUTTON)}>{content}</button>
                ) : (
                  <div aria-current={state === "current" ? "step" : undefined} className="flex items-center gap-2">{content}</div>
                )}
              </li>
            );
          })}
        </ol>
        <p aria-hidden="true" className="pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:hidden">{stepOf} · {steps[index].label}</p>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="space-y-2 md:hidden">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="shrink-0 font-semibold">{stepOf}</span>
          {onStepSelect && index > 0 ? (
            <select
              aria-label={label ?? t("ui.stepper.label")}
              className="min-h-11 min-w-0 max-w-[65%] rounded-lg border bg-card px-2 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              value={index}
              onChange={(event) => onStepSelect(Number(event.target.value))}
            >
              {steps.slice(0, index + 1).map((item, position) => (
                <option key={item.id} value={position}>{item.label}</option>
              ))}
            </select>
          ) : <span className="min-w-0 break-words text-right text-foreground">{steps[index].label}</span>}
        </div>
        <Progress size="sm" value={((index + 1) / steps.length) * 100} label={stepOf} valueText={stepOf} />
      </div>

      <ol aria-label={label ?? t("ui.stepper.label")} className="hidden flex-wrap gap-x-3 gap-y-2 md:flex">
        {steps.map((step, position) => {
          const state = stateOf(position, index);
          const content = (
            <>
              <span aria-hidden="true" className={cn("h-1 w-full rounded-full", BAR[state])} />
              <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                <StepMark state={state} position={position} />
                <span className={cn("min-w-0 truncate group-hover/step:underline", LABEL[state])} title={step.label}>
                  {step.label}
                  <span className="sr-only">{` (${stateTextOf(state)})`}</span>
                </span>
              </span>
            </>
          );

          return (
            <li key={step.id} className="flex min-w-0 flex-[1_1_7rem]">
              {state === "done" && onStepSelect ? (
                <button type="button" onClick={() => onStepSelect(position)} className={cn(ITEM, STEP_BUTTON)}>
                  {content}
                </button>
              ) : (
                <div aria-current={state === "current" ? "step" : undefined} className={ITEM}>
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
