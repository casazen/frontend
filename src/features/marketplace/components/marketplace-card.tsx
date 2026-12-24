import type { ReactNode } from 'react';

interface MarketplaceCardProps {
  tile: ReactNode;
  name: ReactNode;
  pill?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  testId?: string;
}

export function MarketplaceCard({ tile, name, pill, children, actions, testId }: MarketplaceCardProps) {
  return (
    <li className="flex min-w-0 flex-col items-start gap-2 rounded-lg border bg-card p-3.5" data-testid={testId}>
      <div className="flex w-full min-w-0 items-center gap-2.5">
        {tile}
        <h3 className="min-w-0 flex-1 text-sm font-bold wrap-break-word">{name}</h3>
        {pill}
      </div>
      {children}
      {actions ? <div className="mt-auto flex flex-wrap gap-1.5">{actions}</div> : null}
    </li>
  );
}

export const CARD_TEXT = 'text-[13px] wrap-break-word';
export const CARD_NOTE = 'text-xs text-muted-foreground wrap-break-word';
export const CARD_BUTTON = 'h-auto min-h-9 whitespace-normal px-3 py-1.5 text-[13px]';
