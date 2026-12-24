import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** The list of a phone: one white box, a row for each thing, and the whole row is the way in. */
export function MarketplaceList({ children, label, testId }: { children: ReactNode; label?: string; testId?: string }) {
  return (
    <ul role="list" aria-label={label} data-testid={testId} className="list-none divide-y divide-muted overflow-hidden rounded-[10px] border bg-card">
      {children}
    </ul>
  );
}

interface MarketplaceRowProps {
  name: string;
  detail?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  to?: string;
  onOpen?: (event: MouseEvent<HTMLButtonElement>) => void;
  testId?: string;
  openTestId?: string;
  danger?: boolean;
}

export function MarketplaceRow({ name, detail, leading, trailing, to, onOpen, testId, openTestId, danger }: MarketplaceRowProps) {
  const content = (
    <>
      {leading ? <span className="flex w-10 shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-semibold', danger && 'text-danger-foreground')}>{name}</span>
        {detail ? <span className="block text-xs text-foreground/75 wrap-break-word">{detail}</span> : null}
      </span>
      {trailing}
    </>
  );
  const row = 'flex min-h-15 w-full items-center gap-2.5 px-3 py-2 text-start hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
  return (
    <li data-testid={testId}>
      {to ? (
        <Link to={to} className={row} data-testid={openTestId}>{content}</Link>
      ) : onOpen ? (
        <button type="button" className={row} onClick={onOpen} data-testid={openTestId}>{content}</button>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}
