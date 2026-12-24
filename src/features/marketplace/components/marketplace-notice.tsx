import type { ReactNode } from 'react';
import { AlertTriangle, Check, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type NoticeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const TONES: Record<NoticeTone, { box: string; Icon: LucideIcon }> = {
  success: { box: 'border-success-border bg-success-soft text-success-foreground', Icon: Check },
  warning: { box: 'border-warning-border bg-warning-soft text-warning-foreground', Icon: AlertTriangle },
  danger: { box: 'border-danger-border bg-danger-soft text-danger-foreground', Icon: AlertTriangle },
  neutral: { box: 'border-border-strong bg-surface-2 text-foreground/85', Icon: Lock },
  info: { box: 'border-info-border bg-info-soft text-info-foreground', Icon: AlertTriangle },
};

interface MarketplaceNoticeProps {
  tone: NoticeTone;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  role?: 'alert' | 'status';
  testId?: string;
  className?: string;
}

/** One line in a coloured box with its button on the same line, which goes under the text when there is no room. */
export function MarketplaceNotice({ tone, icon, action, children, role, testId, className }: MarketplaceNoticeProps) {
  const { box, Icon: ToneIcon } = TONES[tone];
  const Icon = icon ?? ToneIcon;
  return (
    <div role={role} data-testid={testId} data-tone={tone} className={cn('flex min-w-0 flex-wrap items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm', box, className)}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <div className="min-w-0 flex-[1_1_10rem] wrap-break-word">{children}</div>
      {action}
    </div>
  );
}

/** A part of the page that could not be read: said in the middle of its place, with the way to try again. */
export function MarketplaceProblem({ title, action, testId }: { title: string; action?: ReactNode; testId?: string }) {
  return (
    <div role="alert" data-testid={testId} className="flex flex-col items-center gap-2 rounded-lg border bg-card px-4 py-6 text-center">
      <span className="grid size-8 place-items-center rounded-md bg-danger-soft text-danger-foreground">
        <AlertTriangle aria-hidden="true" className="size-4" />
      </span>
      <p className="font-semibold">{title}</p>
      {action}
    </div>
  );
}
