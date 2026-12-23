import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A part of a form with its title on a line of its own. On a phone there is no box: the title is a small heading over the fields. */
export function DeskCard({ title, children, className, testId }: { title: string; children: ReactNode; className?: string; testId?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn('min-w-0 md:rounded-lg md:border md:bg-card', className)} data-testid={testId}>
      <h2 id={id} className="max-md:mb-2 max-md:text-xs max-md:font-semibold max-md:uppercase max-md:tracking-wide max-md:text-muted-foreground md:border-b md:border-muted md:px-5 md:py-4 md:text-base md:font-semibold">{title}</h2>
      <div className="space-y-4 md:px-5 md:py-4">{children}</div>
    </section>
  );
}
