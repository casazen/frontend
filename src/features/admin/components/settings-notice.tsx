import type { ReactNode } from 'react';
import { CircleCheck, FlaskConical, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'info' | 'test' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, { box: string; icon: LucideIcon }> = {
  info: { box: 'border-info-border bg-info-soft text-info-foreground', icon: Info },
  test: { box: 'border-info-foreground bg-info-soft text-info-foreground', icon: FlaskConical },
  success: { box: 'border-success-foreground bg-success-soft text-success-foreground', icon: CircleCheck },
  warning: { box: 'border-warning-foreground bg-warning-soft text-warning-foreground', icon: TriangleAlert },
  danger: { box: 'border-danger-foreground bg-danger-soft text-danger-foreground', icon: TriangleAlert },
};

/** The one-line notice of the staff boards: the point in bold, the rest after it and the way out on the right. */
export function SettingsNotice({ tone, title, children, action, testId }: { tone: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; testId?: string }) {
  const { box, icon: Icon } = TONES[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} data-testid={testId} className={cn('flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] leading-snug', box)}>
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
        <Icon className="mt-px size-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {title ? <strong className="font-semibold">{title}{children ? ' · ' : null}</strong> : null}
          {children}
        </div>
      </div>
      {action}
    </div>
  );
}
