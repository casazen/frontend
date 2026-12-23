import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface SettingsTableColumn<T> {
  id: string;
  label: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
  /** On a phone the name of the column is not repeated next to its value. */
  bare?: boolean;
}

interface SettingsTableProps<T> {
  label: string;
  columns: SettingsTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  rowTestId?: (row: T) => string;
  testId?: string;
}

/** A table on a wide screen; on a phone each row stacks its cells, every one with the name of its column. */
export function SettingsTable<T>({ label, columns, rows, rowKey, rowTestId, testId }: SettingsTableProps<T>) {
  return (
    <div className="-mx-4 sm:-mx-5">
    <table aria-label={label} className="block w-full text-sm md:table" data-testid={testId}>
      <thead className="sr-only md:not-sr-only md:table-header-group">
        <tr>
          {columns.map((column) => (
            <th key={column.id} scope="col" className={cn('border-y bg-muted/60 px-3 py-2 text-start text-xs font-semibold text-muted-foreground first:ps-5 last:pe-5', column.className)}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block divide-y border-b md:table-row-group">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="grid gap-1.5 px-4 py-3 sm:px-5 md:table-row" data-testid={rowTestId?.(row)}>
            {columns.map((column, index) => (
              <td key={column.id} className={cn('min-w-0 md:table-cell md:px-3 md:py-2.5 md:align-middle md:first:ps-5 md:last:pe-5', index === 0 ? 'font-semibold' : 'flex items-center gap-2', column.className)}>
                {index > 0 && !column.bare && <span aria-hidden="true" className="w-28 shrink-0 text-xs text-muted-foreground md:hidden">{column.label}</span>}
                {column.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
