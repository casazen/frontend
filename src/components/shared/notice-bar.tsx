import type { ReactNode } from 'react';
import { CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type NoticeTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const TONES: Record<NoticeTone, { className: string; icon: LucideIcon }> = {
  info: { className: 'border-info-border bg-info-soft text-info-foreground', icon: Info },
  success: { className: 'border-success-border bg-success-soft text-success-foreground', icon: CircleCheck },
  warning: { className: 'border-warning-border bg-warning-soft text-warning-foreground', icon: TriangleAlert },
  danger: { className: 'border-danger-border bg-danger-soft text-danger-foreground', icon: TriangleAlert },
  neutral: { className: 'border-[var(--stone-300)] bg-[var(--stone-50)] text-foreground/85', icon: Info },
};

interface NoticeBarProps {
  tone: NoticeTone;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** One sentence on a tinted bar, with what can be done about it on the right. */
export function NoticeBar({ tone, icon, actions, className, children }: NoticeBarProps) {
  const look = TONES[tone];
  const Icon = icon ?? look.icon;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3.5 py-2.5 text-sm', look.className, className)}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <div className="min-w-40 flex-1 break-words">{children}</div>
      {actions ? <div className="flex flex-wrap items-center gap-2 text-foreground">{actions}</div> : null}
    </div>
  );
}
