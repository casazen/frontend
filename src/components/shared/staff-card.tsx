import { useId, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StaffCardProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  testId?: string;
}

/** A card of the staff boards that stands on the page: its picture on a tile next to the title, over a line. */
export function StaffCard({ icon: Icon, title, description, children, className, contentClassName, testId }: StaffCardProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-testid={testId} className={cn('min-w-0 rounded-lg border bg-card text-card-foreground', className)}>
      <div className="flex items-center gap-3 border-b px-5 py-3.5 max-md:px-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text"><Icon className="size-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 id={id} className="text-base font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h2>
          {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <div className={cn('space-y-4 px-5 py-4 max-md:px-4', contentClassName)}>{children}</div>
    </section>
  );
}
