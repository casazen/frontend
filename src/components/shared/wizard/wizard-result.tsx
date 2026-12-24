import * as React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, CheckCircle2, Clock, Minus, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react";
import { StatusPill } from "@/components/shared/status/status-pill";
import { Button } from "@/components/ui/button";
import type { StatusTone } from "@/lib/status-dictionary";
import type { WizardDoneAction } from "./wizard-done";

export type WizardResultTone = "done" | "working" | "problem" | "todo" | "retry" | "fix" | "check" | "skipped";

const TONES: Record<WizardResultTone, { tone: StatusTone; icon: LucideIcon; label: string }> = {
  done: { tone: "success", icon: Check, label: "wizard.result.done" },
  working: { tone: "info", icon: RefreshCw, label: "wizard.result.working" },
  problem: { tone: "danger", icon: TriangleAlert, label: "wizard.result.problem" },
  retry: { tone: "danger", icon: TriangleAlert, label: "wizard.result.retry" },
  fix: { tone: "danger", icon: TriangleAlert, label: "wizard.result.fix" },
  check: { tone: "warning", icon: TriangleAlert, label: "wizard.result.problem" },
  skipped: { tone: "neutral", icon: Minus, label: "wizard.result.skipped" },
  todo: { tone: "warning", icon: Clock, label: "wizard.result.todo" },
};

export interface WizardResultRowProps extends Omit<React.LiHTMLAttributes<HTMLLIElement>, "title"> {
  tone: WizardResultTone;
  title: React.ReactNode;
  action?: React.ReactNode;
}

/** A part of what a flow did: how it stands, what it is and what the host can do about it. */
export function WizardResultRow({ tone, title, action, children, ...props }: WizardResultRowProps) {
  const { t } = useTranslation();
  const { tone: pill, icon, label } = TONES[tone];
  return (
    <li className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 py-3" data-tone={tone} {...props}>
      <StatusPill tone={pill} icon={icon} className="shrink-0 max-md:order-2">{t(label)}</StatusPill>
      <div className="min-w-0 flex-1 basis-40 space-y-0.5 max-md:order-1">
        <p className="wrap-break-word text-sm font-semibold">{title}</p>
        <div className="space-y-1 wrap-break-word text-[13px] text-muted-foreground">{children}</div>
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2 max-md:order-3 max-md:w-full max-md:[&>*]:flex-1">{action}</div> : null}
    </li>
  );
}

export interface WizardResultProps {
  title: string;
  detail?: string;
  primary: WizardDoneAction;
  secondary?: WizardDoneAction;
  /** The rows (`WizardResultRow`). */
  children: React.ReactNode;
  /** Under the rows: what to do next, a warning. */
  footnote?: React.ReactNode;
  "data-testid"?: string;
}

/** The end of a guided flow of a stay: a card with one row for each part and the two ways on. */
export function WizardResult({ title, detail, primary, secondary, children, footnote, "data-testid": testId }: WizardResultProps) {
  const { t } = useTranslation();
  const titleId = React.useId();
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby={titleId} data-testid={testId} className="w-full min-w-0 max-w-3xl md:rounded-lg md:border md:bg-card">
      <div className="flex min-w-0 flex-wrap items-center gap-3 max-md:rounded-md max-md:border max-md:border-success-border max-md:bg-success-soft max-md:px-4 max-md:py-2.5 max-md:text-success-foreground md:border-b md:border-muted md:px-5 md:py-4">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-success-soft text-success-foreground max-md:size-5">
          <CheckCircle2 className="size-4" />
        </span>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="min-w-0 flex-1 basis-40 wrap-break-word text-sm font-semibold outline-none md:text-base">{title}</h2>
        {detail ? <p className="text-[13px] text-muted-foreground max-md:hidden">{detail}</p> : null}
      </div>
      <section aria-label={t("wizard.done.whatNext")}>
      <ul role="list" aria-live="polite" className="divide-y divide-border max-md:mt-3 max-md:rounded-lg max-md:border max-md:bg-card max-md:px-3 md:px-5 md:py-1">{children}</ul>
      </section>
      {footnote ? <div className="space-y-3 text-sm max-md:pt-3 md:px-5 md:pb-4">{footnote}</div> : null}
      <div className="flex flex-col gap-2 max-md:flex-col-reverse max-md:pt-4 md:flex-row md:items-center md:justify-between md:rounded-b-lg md:border-t md:bg-[var(--stone-50)] md:px-5 md:py-3.5">
        {secondary ? (
          <Button asChild variant="ghost" className="max-md:h-12 md:h-9 md:text-[13px]">
            <Link to={secondary.to} data-testid="wizard-done-secondary">{secondary.label}</Link>
          </Button>
        ) : <span />}
        <Button asChild className="max-md:h-12 md:h-9 md:text-[13px]">
          <Link to={primary.to} data-testid="wizard-done-primary">{primary.label}</Link>
        </Button>
      </div>
    </section>
  );
}
