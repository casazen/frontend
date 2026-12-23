import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelSectionProps {
  title: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  testId?: string;
}

/** A card with its title over a line, as the staff boards draw every block of a side panel and of a settings page. */
export function PanelSection({ title, children, action, className, testId }: PanelSectionProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-testid={testId} className="min-w-0 rounded-lg border bg-card text-card-foreground">
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3.5">
        <h3 id={id} className="min-w-0 flex-1 text-base font-semibold leading-snug">{title}</h3>
        {action}
      </div>
      <div className={cn('space-y-3 px-5 py-4', className)}>{children}</div>
    </section>
  );
}

/** The pairs of a panel: the name on the left and the value on the right, one under the other. */
export function PanelFacts({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2 text-sm max-md:grid-cols-[auto_minmax(0,1fr)]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground max-md:max-w-40">{label}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere] max-md:text-end">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
