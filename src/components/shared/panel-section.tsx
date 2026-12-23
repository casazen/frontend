import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelSectionProps {
  title: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  testId?: string;
  id?: string;
  /** 2 where the card is a section of the page itself, 3 inside a panel. */
  level?: 2 | 3;
}

/** A card with its title over a line, as the staff boards draw every block of a side panel and of a settings page. */
export function PanelSection({ title, children, action, className, testId, id: anchor, level = 3 }: PanelSectionProps) {
  const id = useId();
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section aria-labelledby={id} data-testid={testId} id={anchor} tabIndex={anchor ? -1 : undefined} className="min-w-0 scroll-mt-24 rounded-lg border bg-card text-card-foreground">
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3.5 max-md:border-b-0 max-md:px-3.5 max-md:pb-0">
        <Heading id={id} className="min-w-0 flex-1 font-sans text-base font-semibold leading-snug tracking-normal max-md:text-[15px]">{title}</Heading>
        {action}
      </div>
      <div className={cn('space-y-3 px-5 py-4 max-md:px-3.5 max-md:pb-3.5 max-md:pt-2.5', className)}>{children}</div>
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
