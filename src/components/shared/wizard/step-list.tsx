import { useId } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusPill } from "@/components/shared/status/status-pill";
import type { StepperStep } from "@/components/ui/stepper";
import { cn } from "@/lib/utils";

interface StepListProps {
  steps: StepperStep[];
  current: number;
  onStepSelect?: (index: number) => void;
}

const ROW = "flex min-h-12 w-full min-w-0 items-center gap-3 rounded-md border bg-card px-3 py-2 text-left text-sm";

/** The steps of a flow as a card with a row for each: the ones done say so and lead back, the current one has the dark outline. */
export function StepList({ steps, current, onStepSelect }: StepListProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-lg border bg-card">
      <h2 id={titleId} className="border-b border-muted px-5 py-4 text-base font-semibold">{t("wizard.stepsTitle")}</h2>
      <ol aria-labelledby={titleId} className="space-y-2 px-5 py-4">
        {steps.map((step, index) => {
          const done = index < current;
          const now = index === current;
          const content = (
            <>
              <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold", done ? "bg-success-soft text-success-foreground" : "bg-muted")}>{index + 1}</span>
              <span className="min-w-0 flex-1 wrap-break-word">{step.label}</span>
              {done ? <StatusPill tone="success" icon={Check}>{t("wizard.stepDone")}</StatusPill> : <span className="sr-only">{t(now ? "ui.stepper.current" : "ui.stepper.todo")}</span>}
            </>
          );
          return (
            <li key={step.id}>
              {done && onStepSelect ? (
                <button type="button" onClick={() => onStepSelect(index)} className={cn(ROW, "hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring")}>{content}</button>
              ) : (
                <div aria-current={now ? "step" : undefined} className={cn(ROW, now && "border-(--ink-800) shadow-[inset_0_0_0_1px_var(--ink-800)]")}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
