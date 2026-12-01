import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { pipelineIndex, STATUS_PIPELINES, type StatusKind, type StatusOf, type StatusPerspective } from "@/lib/status-dictionary";
import { StatusBadge } from "./status-badge";
import { STATUS_ICONS } from "./status-icons";
import { getStatusView } from "./status-view";

export interface StatusPipelineProps<K extends StatusKind> {
  kind: K;
  status: StatusOf<K>;
  perspective?: StatusPerspective;
  variant?: "pills" | "steps";
  captions?: Partial<Record<StatusOf<K>, string>>;
  className?: string;
}

type Position = "done" | "current" | "todo";

function positionOf(index: number, current: number): Position {
  if (index < current) return "done";
  return index === current ? "current" : "todo";
}

const NODE_STYLES: Record<Position, string> = {
  done: "bg-primary-soft text-primary-text ring-1 ring-primary/40",
  current: "bg-primary-soft text-primary-text ring-2 ring-primary",
  todo: "bg-card text-foreground/70 ring-1 ring-border",
};

const LABEL_STYLES: Record<Position, string> = {
  done: "text-foreground",
  current: "font-semibold text-foreground",
  todo: "text-foreground/70",
};

/**
 * Where a thing is on its way: the states it goes through, the ones behind it done, the current one marked, the ones
 * ahead still to do. Done steps have a check, the current one is bold and `aria-current`, and each one says its state in
 * words for a screen reader: the position is never told by color alone. A state off the usual path (cancelled, rejected)
 * is shown by itself. A kind with no path renders nothing.
 */
export function StatusPipeline<K extends StatusKind>({ kind, status, perspective = "host", variant = "pills", captions, className }: StatusPipelineProps<K>) {
  const { t, i18n } = useTranslation();
  const steps = STATUS_PIPELINES[kind] as ReadonlyArray<string> | undefined;
  if (!steps) return null;

  const current = pipelineIndex(kind, status);
  if (current < 0) {
    return (
      <div className={cn("flex min-w-0 flex-wrap items-center gap-2", className)} data-status-pipeline="off-path">
        <StatusBadge kind={kind} status={status} perspective={perspective} />
        <span className="sr-only">{t("status.pipeline.offPath")}</span>
      </div>
    );
  }

  if (variant === "steps") {
    const captionOf = (step: string) => (captions as Partial<Record<string, string>> | undefined)?.[step];
    return (
      <ol aria-label={t("status.pipeline.label")} className={cn("flex w-full min-w-0 items-start", className)} data-status-pipeline="steps">
        {steps.map((step, index) => {
          const view = getStatusView(kind, step, perspective, t, i18n);
          const position = positionOf(index, current);
          const Icon = position === "done" ? Check : STATUS_ICONS[view.icon];
          const caption = position === "todo" ? undefined : captionOf(step);
          return (
            <li
              key={step}
              aria-current={position === "current" ? "step" : undefined}
              data-position={position}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 px-0.5 text-center"
            >
              {index > 0 ? (
                <span aria-hidden="true" className={cn("absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2", index <= current ? "bg-primary" : "bg-border")} />
              ) : null}
              <span aria-hidden="true" className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-inset", NODE_STYLES[position])}>
                <Icon className="size-4" />
              </span>
              <span className={cn("min-w-0 max-w-full break-words text-xs leading-tight sm:text-sm", LABEL_STYLES[position])}>{view.label}</span>
              {caption ? <span className="min-w-0 max-w-full break-words text-xs leading-tight text-foreground/70">{caption}</span> : null}
              <span className="sr-only">{` (${t(`status.pipeline.${position}`)})`}</span>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol aria-label={t("status.pipeline.label")} className={cn("flex min-w-0 flex-wrap gap-2", className)} data-status-pipeline="path">
      {steps.map((step, index) => {
        const view = getStatusView(kind, step, perspective, t, i18n);
        const position = positionOf(index, current);
        const Icon = position === "done" ? Check : STATUS_ICONS[view.icon];
        return (
          <li
            key={step}
            aria-current={position === "current" ? "step" : undefined}
            data-position={position}
            className={cn(
              "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              position === "current" && "bg-primary-soft font-semibold text-foreground ring-primary",
              position === "done" && "bg-muted text-foreground ring-border",
              position === "todo" && "bg-background text-foreground ring-border"
            )}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 break-words">{view.label}</span>
            <span className="sr-only">{` (${t(`status.pipeline.${position}`)})`}</span>
          </li>
        );
      })}
    </ol>
  );
}
