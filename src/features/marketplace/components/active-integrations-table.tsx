import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { EntryChip } from './entry-tile';
import { MarketplaceList } from './marketplace-list';

const COLUMNS = ['name', 'where', 'status', 'activation'] as const;
const HEAD = 'border-b bg-surface-2 px-3 py-2 text-start text-xs font-semibold text-foreground/75';
const CELL = 'px-3 py-2.5 align-middle';
export const ROW_BUTTON = 'h-9 px-3 text-[13px]';

/** The integrations as a table on a computer and as a list of rows that open on a phone. */
export function ActiveIntegrationsTable({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  if (isPhone) {
    return (
      <MarketplaceList label={t('marketplace.mine.integrations.title')} testId="marketplace-active-integrations">
        {children}
      </MarketplaceList>
    );
  }
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-sm" aria-label={t('marketplace.mine.integrations.title')}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={HEAD}>
                {t(`marketplace.mine.columns.${column}`)}
              </th>
            ))}
            <th scope="col" className={HEAD}>
              <span className="sr-only">{t('marketplace.mine.columns.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-muted" data-testid="marketplace-active-integrations">
          {children}
        </tbody>
      </table>
    </div>
  );
}

interface ActiveTableRowProps {
  testId: string;
  name: string;
  chip?: string;
  where: string;
  whereTestId?: string;
  status: ReactNode;
  activation: ReactNode;
  actions: ReactNode;
}

export function ActiveTableRow({ testId, name, chip = name, where, whereTestId, status, activation, actions }: ActiveTableRowProps) {
  return (
    <tr data-testid={testId}>
      <th scope="row" className={cn(CELL, 'text-start font-normal')}>
        <span className="flex items-center gap-1.5">
          <EntryChip name={chip} />
          <span className="min-w-0 wrap-break-word">{name}</span>
        </span>
      </th>
      <td className={CELL} data-testid={whereTestId}>{where}</td>
      <td className={CELL}>{status}</td>
      <td className={cn(CELL, 'text-[13px]')}>{activation}</td>
      <td className={CELL}>
        <div className="flex items-center justify-end gap-2">{actions}</div>
      </td>
    </tr>
  );
}

export interface ManageAction {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  testId?: string;
}

export function ManageMenu({ name, actions, disabled, testId }: { name: string; actions: readonly ManageAction[]; disabled?: boolean; testId: string }) {
  const { t } = useTranslation();
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={ROW_BUTTON} disabled={disabled} aria-label={t('marketplace.mine.card.actionsAria', { name })} data-testid={testId}>
          {t('marketplace.card.manage')}
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-1.5">
        <DropdownMenuLabel className="px-2 py-1 text-xs font-normal text-muted-foreground">{t('marketplace.mine.card.actionsAria', { name })}</DropdownMenuLabel>
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.id}
            className={cn('min-h-9 text-[13px] font-semibold pointer-coarse:min-h-11', action.danger && 'text-danger-foreground focus:text-danger-foreground')}
            disabled={action.disabled}
            onSelect={action.onSelect}
            data-testid={action.testId}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
