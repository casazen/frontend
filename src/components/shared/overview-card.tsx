import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface OverviewCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: string;
  hint?: ReactNode;
  aside?: ReactNode;
}

export function OverviewCard({ title, hint, aside, className, children, ...props }: OverviewCardProps) {
  const titleId = useId();
  return (
    <section {...props} aria-labelledby={titleId} className={cn('min-w-0 rounded-lg border border-border bg-card', className)}>
      <header className="flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/70 px-4 py-2 sm:px-5">
        <h2 id={titleId} className="min-w-0 break-words text-base font-semibold">{title}</h2>
        {hint}
        {aside ? <div className="ml-auto flex flex-wrap items-center gap-2">{aside}</div> : null}
      </header>
      <div className="flex min-w-0 flex-col gap-3.5 px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

interface OverviewRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  detail?: ReactNode;
}

export function OverviewRow({ title, detail, children, className, ...props }: OverviewRowProps) {
  return (
    <div {...props} className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2', className)}>
      <div className="min-w-0 flex-1 basis-48">
        <p className="break-words text-sm font-semibold">{title}</p>
        {detail ? <p className="break-words text-[0.8125rem] text-foreground/70">{detail}</p> : null}
      </div>
      {children}
    </div>
  );
}
