import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp, Image as ImageIcon, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DialogTitle } from '@/components/ui/dialog';
import { CopyButton } from '@/components/shared/copy-button';
import { cn } from '@/lib/utils';
import type { StatusTone } from '@/lib/status-dictionary';

const TONES: Record<StatusTone, string> = {
  neutral: 'border-border-strong bg-surface-2 text-foreground/85',
  info: 'border-info-border bg-info-soft text-info-foreground',
  success: 'border-success-border bg-success-soft text-success-foreground',
  warning: 'border-warning-border bg-warning-soft text-warning-foreground',
  danger: 'border-danger-border bg-danger-soft text-danger-foreground',
};

const NOTICE_TONES: Record<StatusTone, string> = {
  neutral: 'border-border-strong bg-surface-2',
  info: 'border-info-border bg-info-soft',
  success: 'border-success-border bg-success-soft',
  warning: 'border-warning-border bg-warning-soft',
  danger: 'border-danger-border bg-danger-soft',
};

export function DeskPill({ tone = 'neutral', className, children, ...props }: { tone?: StatusTone } & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('inline-flex min-h-5.5 max-w-full items-center rounded-full border px-2 py-px text-xs font-semibold', TONES[tone], className)} {...props}>
      {children}
    </span>
  );
}

export function PropertyCode({ code }: { code?: string | null }) {
  return code ? (
    <span className="me-1 inline-grid h-5 min-w-8.5 place-items-center rounded-sm border border-border-strong bg-muted px-1.25 align-middle font-mono text-[11px] font-bold leading-none tracking-wider text-foreground/85">{code}</span>
  ) : null;
}

export function DeskNotice({ tone, title, children, then, testId }: { tone: StatusTone; title: ReactNode; children?: ReactNode; then?: ReactNode; testId?: string }) {
  return (
    <section className={cn('space-y-0.5 rounded-lg border px-3.5 py-3', NOTICE_TONES[tone])} data-testid={testId} data-tone={tone}>
      <h3 className="text-base font-semibold leading-snug">{title}</h3>
      {children ? <div className="text-sm leading-normal">{children}</div> : null}
      {then ? <p className="text-[13px] leading-normal text-muted-foreground">{then}</p> : null}
    </section>
  );
}

export function DeskSection({ title, action, children, testId }: { title: ReactNode; action?: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <section className="space-y-1.5" data-testid={testId}>
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface DeskLine {
  label: ReactNode;
  value: ReactNode;
  total?: boolean;
}

export function DeskLines({ lines, testId }: { lines: readonly DeskLine[]; testId?: string }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm" data-testid={testId}>
      {lines.map((line, index) => (
        <div key={index} className="contents">
          <dt className={cn('wrap-break-word', line.total ? 'border-t pt-1.5 font-bold' : 'text-muted-foreground')}>{line.label}</dt>
          <dd className={cn('text-right tabular-nums', line.total ? 'border-t pt-1.5 font-bold' : 'font-medium')}>{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DeskQuote({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <>
      <blockquote className="whitespace-pre-wrap rounded-md bg-surface-2 px-3 py-2.5 text-sm wrap-break-word">«{children}»</blockquote>
      {note ? <p className="text-[13px] text-muted-foreground">{note}</p> : null}
    </>
  );
}

export function DeskPhotoTile({ src, failed, caption, by, label, onOpen, large = false }: { src?: string | null; failed?: boolean; caption?: string | null; by?: string | null; label: string; onOpen?: () => void; large?: boolean }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={!onOpen}
      aria-label={label}
      className={cn(
        'relative flex min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border border-border-strong bg-muted p-1.5 text-center text-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        large ? 'h-28 w-full' : 'h-18 w-24',
      )}
    >
      {src && !failed ? <img src={src} alt="" className="absolute inset-0 size-full object-cover" /> : <ImageIcon aria-hidden="true" className={large ? 'size-6' : 'size-4'} strokeWidth={1.75} />}
      {caption || by ? (
        <span className={cn('max-w-full', src && !failed && 'absolute inset-x-0 bottom-0 bg-background/90 px-1 py-0.5')}>
          {caption ? <span className={cn('line-clamp-2 font-semibold wrap-break-word', large ? 'text-xs' : 'text-[11px]')}>{caption}</span> : null}
          {by ? <span className="block truncate text-xs text-muted-foreground">{by}</span> : null}
        </span>
      ) : null}
    </button>
  );
}

export interface DeskMovement {
  key: string;
  title: string;
  at?: string | null;
  amount: string;
  state: string;
  tone: StatusTone;
  ids?: readonly (string | null | undefined)[];
  extra?: ReactNode;
}

export function DeskMovements({ title, movements, testId = 'desk-movements' }: { title: string; movements: readonly DeskMovement[]; testId?: string }) {
  if (movements.length === 0) return null;
  return (
    <DeskSection title={title} testId={testId}>
      <ol className="divide-y rounded-lg border">
        {movements.map((movement) => (
          <li key={movement.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5 text-sm" data-testid={`desk-movement-${movement.key}`}>
            <span className="font-semibold">{movement.title}</span>
            <span className="text-right font-semibold tabular-nums">{movement.amount}</span>
            <span className="text-[13px] text-muted-foreground">{movement.at}</span>
            <span className="text-right">
              <DeskPill tone={movement.tone}>{movement.state}</DeskPill>
            </span>
            {movement.ids?.some(Boolean) ? (
              <span className="col-span-2 flex flex-wrap items-center gap-x-1.5">
                {movement.ids.filter((id): id is string => Boolean(id)).map((id) => (
                  <span key={id} className="inline-flex max-w-full items-center gap-0.5 font-mono text-[13px]">
                    <span className="min-w-0 break-all">{id}</span>
                    <CopyButton value={id} />
                  </span>
                ))}
              </span>
            ) : null}
            {movement.extra ? <div className="col-span-2">{movement.extra}</div> : null}
          </li>
        ))}
      </ol>
    </DeskSection>
  );
}

export interface DeskPosition {
  onPrevious?: () => void;
  onNext?: () => void;
}

interface DeskPanelProps {
  kicker: ReactNode;
  title: ReactNode;
  pill?: ReactNode;
  sub?: ReactNode;
  close: () => void;
  position?: DeskPosition;
  footer?: ReactNode;
  children: ReactNode;
  testId?: string;
}

const HEAD_BUTTON =
  'grid size-11 shrink-0 place-items-center rounded-md hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The content of a drawer with `look: 'desk'`: head, body that scrolls, and one foot with the actions of the moment. */
export function DeskPanel({ kicker, title, pill, sub, close, position, footer, children, testId }: DeskPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid={testId}>
      <header className="shrink-0 border-muted px-4 pt-1 md:border-b md:px-5.5 md:pb-4.5 md:pt-3.5">
        <div className="flex items-center gap-0 max-md:-mx-4 max-md:border-b max-md:border-muted max-md:pb-1 max-md:pe-1 max-md:ps-4">
          <p className="min-w-0 flex-1 text-[13px] text-muted-foreground max-md:text-xs max-md:font-semibold max-md:uppercase max-md:tracking-wide" data-testid="desk-kicker">{kicker}</p>
          {position ? (
            <>
              <button type="button" className={HEAD_BUTTON} disabled={!position.onPrevious} onClick={position.onPrevious} aria-label={t('desk.previous')} data-testid="desk-previous">
                <ChevronUp aria-hidden="true" className="size-4" />
              </button>
              <button type="button" className={HEAD_BUTTON} disabled={!position.onNext} onClick={position.onNext} aria-label={t('desk.next')} data-testid="desk-next">
                <ChevronDown aria-hidden="true" className="size-4" />
              </button>
            </>
          ) : null}
          <button type="button" className={cn(HEAD_BUTTON, 'md:-me-1')} onClick={close} aria-label={t('shared.close')} data-testid="desk-close">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 max-md:pt-3">
          <DialogTitle className="min-w-0 text-[22px] max-md:text-xl font-bold leading-snug tracking-tight text-(--ink-800) wrap-break-word">{title}</DialogTitle>
          {pill}
        </div>
        {sub ? <div className="mt-2 text-[13px] text-muted-foreground wrap-break-word">{sub}</div> : null}
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 md:px-5.5 md:py-4.5" data-testid="desk-body">
        {children}
      </div>
      {footer ? (
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-background px-4 py-3.5 max-md:bg-card max-md:py-2 max-md:[&>*]:min-h-12 max-md:[&>*]:flex-1 md:px-5.5" data-testid="desk-footer">
          {footer}
        </footer>
      ) : null}
    </div>
  );
}
