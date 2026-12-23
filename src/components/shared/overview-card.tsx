import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A quiet action on a computer is a button with a border on a phone, where the actions of a card fill its width. */
export const QUIET_ACTION = 'max-md:border max-md:border-[color:var(--stone-400)] max-md:bg-card';

const CARD_BUTTONS = '[&_.h-9]:text-[0.8125rem] [&_.border-input:not(:hover)]:bg-card';

interface OverviewCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: string;
  hint?: ReactNode;
  aside?: ReactNode;
}

export function OverviewCard({ title, hint, aside, className, children, ...props }: OverviewCardProps) {
  const titleId = useId();
  return (
    <section {...props} aria-labelledby={titleId} className={cn('min-w-0 rounded-lg border border-border bg-card max-md:rounded-[10px]', className)}>
      <header className="flex min-h-14 items-center gap-x-2 border-b border-border/70 px-5 py-2 max-md:min-h-0 max-md:border-b-0 max-md:px-3.5 max-md:pb-0 max-md:pt-3 max-md:[&_button]:-my-3">
        <h2 id={titleId} className="min-w-0 break-words text-base font-semibold max-md:leading-snug">{title}</h2>
        {hint}
        {aside ? <div className="ml-auto flex shrink-0 items-center gap-2">{aside}</div> : null}
      </header>
      <div className={cn('flex min-w-0 flex-col gap-3.5 px-5 py-4 max-md:gap-2 max-md:px-3.5 max-md:pb-3 max-md:pt-2', CARD_BUTTONS)}>{children}</div>
    </section>
  );
}

interface OverviewRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  detail?: ReactNode;
}

export function OverviewRow({ title, detail, children, className, ...props }: OverviewRowProps) {
  return (
    <div {...props} className={cn('flex min-w-0 items-center gap-3 border-b border-border/70 py-1 last:border-b-0 max-md:flex-wrap max-md:gap-y-2 max-md:border-b-0 max-md:py-0', className)}>
      <div className="min-w-0 flex-1 basis-40">
        <p className="break-words text-sm font-semibold">{title}</p>
        {detail ? <p className="break-words text-[0.8125rem] text-foreground/70">{detail}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** One line of a card on a phone: what it is on the left, how it is on the right. */
export function OverviewFact({ label, children, ...props }: Omit<HTMLAttributes<HTMLDivElement>, 'title'> & { label: ReactNode }) {
  return (
    <div {...props} className="flex min-w-0 items-baseline justify-between gap-3 text-sm">
      <span className="min-w-0 break-words text-foreground/70">{label}</span>
      <span className="shrink-0 text-end font-medium tabular-nums">{children}</span>
    </div>
  );
}

/** The actions of a card: side by side on a computer; on a phone each fills the card, or two share a line (`pair`). */
export function OverviewActions({ pair = false, className, children }: { pair?: boolean; className?: string; children: ReactNode }) {
  return <div className={cn('flex flex-wrap gap-2 max-md:grid', pair && 'max-md:grid-cols-2 max-md:[&>*]:gap-1.5 max-md:[&>*]:px-1.5 [&_svg]:shrink-0 max-md:[&>:only-child]:col-span-2', className)}>{children}</div>;
}
