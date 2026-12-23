import * as React from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { StatusIconName, StatusKind, StatusOf, StatusPerspective, StatusTone } from "@/lib/status-dictionary";
import { STATUS_ICONS } from "./status-icons";
import { getStatusView, STATUS_TONE_CLASSES } from "./status-view";

export interface StatusBadgeProps<K extends StatusKind> extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  kind: K;
  status: StatusOf<K>;
  perspective?: StatusPerspective;
  size?: "default" | "lg";
  label?: string;
  tone?: StatusTone;
  icon?: StatusIconName;
  /** `pill`: the round shape of the lists and of the cards of a page. `plain`: the same with the word alone, which already says the state. */
  look?: "tag" | "pill" | "plain";
}

/**
 * The state of a thing: an icon and a word on a soft background. The word is always there, so the state is never told
 * by color alone. It is a `span`, so it fits in a line of text or in a table cell; a long name wraps instead of
 * pushing the layout.
 *
 *     <StatusBadge kind="lease" status={lease.status} />
 */
export function StatusBadge<K extends StatusKind>({
  kind,
  status,
  perspective = "host",
  size = "default",
  label,
  tone,
  icon,
  look = "tag",
  className,
  ...props
}: StatusBadgeProps<K>) {
  const { t, i18n } = useTranslation();
  const view = getStatusView(kind, status, perspective, t, i18n);
  const Icon = STATUS_ICONS[icon ?? view.icon];

  return (
    <span
      data-status-kind={kind}
      data-status={status}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-sm font-medium ring-1 ring-inset",
        size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs",
        look !== "tag" && "min-h-[22px] rounded-full py-0 font-semibold whitespace-nowrap",
        STATUS_TONE_CLASSES[tone ?? view.tone],
        className
      )}
      {...props}
    >
      {look === "plain" ? null : <Icon aria-hidden="true" className={cn("shrink-0", size === "lg" ? "size-4" : look === "pill" ? "size-3" : "size-3.5")} />}
      <span className="min-w-0 break-words">{label ?? view.label}</span>
    </span>
  );
}
