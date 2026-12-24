import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MineCardProps {
  title: string;
  description?: string;
  /** The first two parts of the page have no title on a phone: what they are is plain from the rows. */
  phoneTitle?: boolean;
  /** The table goes from edge to edge of the card. */
  flush?: boolean;
  children: ReactNode;
  testId?: string;
  guide?: string;
}

export function MineCard({ title, description, phoneTitle = true, flush = false, children, testId, guide }: MineCardProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-testid={testId} data-guide={guide} className="min-w-0 rounded-lg md:border md:bg-card">
      <h2
        id={titleId}
        className={cn(
          'text-base font-semibold text-(--ink-800) md:border-b md:border-muted md:px-5 md:py-4',
          phoneTitle ? 'max-md:pb-2.5 max-md:text-xs max-md:uppercase max-md:tracking-[0.04em] max-md:text-muted-foreground' : 'max-md:sr-only',
        )}
      >
        {title}
      </h2>
      <div className={cn('space-y-3.5 max-md:space-y-2.5', !flush && 'md:px-5 md:py-4')}>
        {description ? <p className="text-[13px] text-muted-foreground max-md:sr-only">{description}</p> : null}
        {children}
      </div>
    </section>
  );
}
