import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StepperStep } from "@/components/ui/stepper";
import { cn } from "@/lib/utils";

interface StepChipsProps {
  steps: StepperStep[];
  current: number;
  onStepSelect?: (index: number) => void;
}

const CHIP = "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold pointer-coarse:min-h-11";

/** The steps of a flow as chips: the ones done have a check and lead back, the current one is filled. */
export function StepChips({ steps, current, onStepSelect }: StepChipsProps) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t("ui.stepper.label")} className="flex flex-wrap gap-2">
      {steps.map((step, index) => {
        const done = index < current;
        const now = index === current;
        const content = (
          <>
            {done && <Check aria-hidden="true" className="size-3.5" />}
            {index + 1} · {step.label}
            <span className="sr-only">{` (${t(done ? "ui.stepper.done" : now ? "ui.stepper.current" : "ui.stepper.todo")})`}</span>
          </>
        );
        return (
          <li key={step.id}>
            {done && onStepSelect ? (
              <button
                type="button"
                onClick={() => onStepSelect(index)}
                className={cn(CHIP, "border-success-border bg-success-soft text-success-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2")}
              >
                {content}
              </button>
            ) : (
              <span aria-current={now ? "step" : undefined} className={cn(CHIP, now ? "border-primary bg-primary text-primary-foreground" : done ? "border-success-border bg-success-soft text-success-foreground" : "bg-card text-muted-foreground")}>
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
