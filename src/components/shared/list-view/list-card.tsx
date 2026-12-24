import { useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useSwipe, type SwipeSide } from './use-swipe';
import type { ListCardContent, ListSwipeAction } from './list-types';

export interface BuiltCard {
  content: ListCardContent;
  title: ReactNode;
}

export function ListCardBody({ content, title }: { content: ListCardContent; title: ReactNode }) {
  const { lead, sub, status, meta, foot } = content;
  return (
    <div className="min-w-0">
      {content.cover}
      <div className={cn('flex gap-y-1.5', content.oneLine ? 'items-center gap-x-2.5' : 'flex-wrap items-start gap-x-3')}>
        {lead ? <div className={cn("shrink-0 empty:hidden", content.hideLeadOnPhone && "max-md:hidden")}>{lead}</div> : null}
        <div className={cn('min-w-0', content.oneLine ? 'flex-1' : 'flex-[1_1_12rem]')}>
          <div className={cn('break-words font-semibold leading-snug', content.oneLine ? 'text-sm' : 'text-base')}>{title}</div>
          {sub ? <div className={cn('mt-0.5 break-words text-foreground/70', content.oneLine ? 'text-xs' : 'text-sm')}>{sub}</div> : null}
        </div>
        {status ? <div className={content.oneLine ? 'shrink-0' : 'max-w-full wrap-anywhere'}>{status}</div> : null}
      </div>
      {meta && meta.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/70">
          {meta.map((item, index) => {
            const Icon = item.icon;
            return (
              <span key={index} className="inline-flex min-w-0 items-center gap-1.5">
                {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
                {item.label ? <span className="sr-only">{item.label}: </span> : null}
                <span className="min-w-0 break-words">{item.text}</span>
              </span>
            );
          })}
        </div>
      ) : null}
      {foot ? <div className="mt-3">{foot}</div> : null}
    </div>
  );
}

/** The row of a `singleRow` list on a phone: who it is on two lines, with the state and «⋯» at its side. */
export function ListRowBody({ content, title, actions }: { content: ListCardContent; title: ReactNode; actions: ReactNode }) {
  const { lead, sub, status, meta, foot } = content;
  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-3">
      {lead ? <div className="shrink-0">{lead}</div> : null}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className={cn('text-[15px] font-semibold leading-snug', !foot && 'text-primary-text [&_[data-list-opener]]:text-primary-text')}>{title}</div>
        {sub ? <div className="mt-0.5 text-[13px] text-muted-foreground">{sub}</div> : null}
        {meta && meta.length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            {meta.map((item, index) => <span key={index} className="min-w-0">{item.label ? <span className="sr-only">{item.label}: </span> : null}{item.text}</span>)}
          </div>
        ) : null}
        {foot ? <div className="mt-2">{foot}</div> : null}
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1">
        {status}
        {actions}
      </div>
    </div>
  );
}

const UNDER_TONE: Record<NonNullable<ListSwipeAction['tone']>, string> = {
  accent: 'bg-primary text-primary-foreground',
  success: 'bg-success-soft text-success-foreground',
  neutral: 'bg-secondary text-secondary-foreground',
  danger: 'bg-danger-soft text-danger-foreground',
};

function UnderAction({ action }: { action?: ListSwipeAction | null }) {
  if (!action) return <span />;
  const Icon = action.icon;
  return (
    <div className={cn('flex w-24 flex-col items-center justify-center gap-1 px-2 text-center text-xs font-semibold', UNDER_TONE[action.tone ?? 'accent'])}>
      {Icon ? <Icon className="size-5" aria-hidden="true" /> : null}
      <span className="break-words">{action.label}</span>
    </div>
  );
}

interface SwipeSurfaceProps {
  right?: ListSwipeAction | null;
  left?: ListSwipeAction | null;
  enabled?: boolean;
  children: ReactNode;
}

export function SwipeSurface({ right, left, enabled = true, children }: SwipeSurfaceProps) {
  const navigate = useNavigate();
  const fire = useCallback(
    (side: SwipeSide) => {
      const action = side === 'right' ? right : left;
      if (!action) return;
      if (action.href) void navigate(action.href);
      else action.onSelect?.();
    },
    [left, navigate, right],
  );
  const { surfaceRef, handlers } = useSwipe({ enabled: enabled && Boolean(right || left), canRight: Boolean(right), canLeft: Boolean(left), onFire: fire });

  if (!right && !left) return <>{children}</>;
  return (
    <div className="relative overflow-hidden" data-testid="swipe-card">
      {/* A little inside the card, or its colours show around the rounded corners at rest. */}
      <div aria-hidden="true" className="absolute inset-[3px] flex items-stretch justify-between">
        <UnderAction action={right} />
        <UnderAction action={left} />
      </div>
      <div ref={surfaceRef} className="relative touch-pan-y bg-card" {...handlers}>
        {children}
      </div>
    </div>
  );
}
