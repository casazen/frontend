import * as React from 'react';
import { ArrowRight } from 'lucide-react';
import { SectionCardsContext } from '@/contexts/section-cards-context';
import { cn } from '@/lib/utils';
import { CalmActionButton, type CalmAction } from './calm-action';
import { QUIET_ACTION } from './calm-styles';

type PlainSectionAction =
  | { actionLabel?: undefined; href?: undefined; state?: undefined; onAction?: undefined }
  | { actionLabel: string; href: string; state?: unknown; onAction?: undefined }
  | { actionLabel: string; onAction: () => void; href?: undefined; state?: undefined };

export type PlainSectionProps = Omit<React.HTMLAttributes<HTMLElement>, 'title'> &
  PlainSectionAction & {
    title: string;
    count?: number;
    actionAriaLabel?: string;
    actionTestId?: string;
  };

export function PlainSection({
  title,
  count,
  actionLabel,
  actionAriaLabel,
  actionTestId,
  href,
  state,
  onAction,
  children,
  className,
  ...props
}: PlainSectionProps) {
  const titleId = React.useId();
  const card = React.useContext(SectionCardsContext);
  const action: CalmAction | null =
    actionLabel === undefined
      ? null
      : href !== undefined
        ? { label: actionLabel, href, state, ariaLabel: actionAriaLabel, testId: actionTestId }
        : onAction !== undefined
          ? { label: actionLabel, onClick: onAction, ariaLabel: actionAriaLabel, testId: actionTestId }
          : null;

  if (card) {
    return (
      <section {...props} aria-labelledby={titleId} className={cn('min-w-0 rounded-lg border bg-card', className)}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-3 sm:px-5">
          <h2 id={titleId} className="flex min-h-7 min-w-0 flex-wrap items-center gap-2 break-words text-base font-semibold">
            {title}
            {count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-muted px-1.5 text-xs font-semibold tabular-nums">{count}</span> : null}
          </h2>
          {action ? <CalmActionButton action={action} variant="ghost" size="sm" iconRight={<ArrowRight />} className={cn(QUIET_ACTION, '-me-2')} /> : null}
        </div>
        <div className="space-y-3 px-4 py-4 sm:px-5">{children}</div>
      </section>
    );
  }

  return (
    <section {...props} aria-labelledby={titleId} className={cn('min-w-0 space-y-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {/* Not a flex box: the words of the title (and of a long name in it) wrap as text does, instead of keeping their width. */}
        <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
          {title}
          {count ? (
            <>
              {' '}
              <span className="text-sm font-semibold tabular-nums text-foreground/70">{count}</span>
            </>
          ) : null}
        </h2>
        {action ? <CalmActionButton action={action} variant="ghost" size="sm" iconRight={<ArrowRight />} className={QUIET_ACTION} /> : null}
      </div>
      {children}
    </section>
  );
}
