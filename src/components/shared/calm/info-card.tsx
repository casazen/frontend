import * as React from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CalmActionButton, type CalmAction } from './calm-action';
import { QUIET_ACTION } from './calm-styles';
import { TONE_STYLES, type CalmTone } from './calm-tone';

export interface InfoCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  icon?: LucideIcon;
  title: string;
  titleAs?: 'h2' | 'h3';
  tone?: CalmTone | 'muted';
  status?: React.ReactNode;
  hint?: React.ReactNode;
  aside?: React.ReactNode;
  action?: CalmAction;
  children?: React.ReactNode;
  /** The title in its own band above the content, as the cards of a booking. */
  divided?: boolean;
  bodyClassName?: string;
  /** Lets a page that has just changed put the focus on the title. */
  titleRef?: React.Ref<HTMLHeadingElement>;
}

export function InfoCard({ icon: Icon, title, titleAs: Title = 'h2', tone = 'neutral', status, hint, aside, action, children, divided = false, bodyClassName, titleRef, className, ...props }: InfoCardProps) {
  const titleId = React.useId();
  const style = tone === 'muted' ? { badge: 'bg-muted', accent: 'text-foreground/70' } : TONE_STYLES[tone];

  return (
    <section {...props} aria-labelledby={titleId} className={cn('flex min-w-0 flex-col border border-border bg-card', divided ? 'rounded-lg' : 'gap-3 rounded-xl p-4', className)}>
      <header className={cn('flex flex-wrap items-center gap-x-2 gap-y-1', divided && 'min-h-16 px-4 py-2.5 sm:px-5 max-md:min-h-0 max-md:py-3', divided && children && 'border-[var(--stone-100)] max-md:pb-0 md:border-b')}>
        <div className={cn('flex min-w-0 flex-initial items-center', divided ? 'gap-3' : 'gap-2')}>
          {Icon && (
            <span aria-hidden="true" className={cn('cz-icon-tile shrink-0 forced-colors:outline-1 [--cz-icon-tile-size:2rem] [--cz-icon-size:1rem]', style.badge, style.accent, divided && 'max-md:hidden')}>
              <Icon strokeWidth={1.75} />
            </span>
          )}
          <Title id={titleId} ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="min-w-0 outline-none break-words text-base font-semibold leading-snug">
            {title}
          </Title>
          {hint}
        </div>
        {status || aside || action ? (
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
            {status}
            {aside}
            {action ? (
              <CalmActionButton action={action} variant={divided ? 'link' : 'ghost'} size="sm" iconRight={divided ? undefined : <ArrowRight />}
                className={cn(QUIET_ACTION, divided && 'underline')} />
            ) : null}
          </div>
        ) : null}
      </header>
      {divided && children ? <div className={cn('flex min-w-0 flex-col gap-3.5 px-4 py-4 sm:px-5 max-md:gap-3 max-md:pt-2.5', bodyClassName)}>{children}</div> : children}
    </section>
  );
}
