import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { groups, taskGroupIndex } from './lib/task-categories';

export function TaskGroups<T>({
  items,
  typeOf,
  renderItem,
  summary,
  compact,
  expanded,
  urgent,
}: {
  items: readonly T[];
  typeOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  summary: (item: T) => string;
  compact?: boolean;
  expanded?: boolean;
  urgent?: (item: T) => boolean;
}) {
  const { t } = useTranslation();
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const key = groups[taskGroupIndex(typeOf(item))].key;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }
  const orderedGroups = compact ? Array.from(buckets.values(), rows => groups[taskGroupIndex(typeOf(rows[0]))]) : groups;
  return (
    <div
      className={
        compact
          ? 'divide-y overflow-hidden rounded-xl border bg-card'
          : 'space-y-3'
      }
    >
      {orderedGroups.map(({ key, icon: Icon }) => {
        const rows = buckets.get(key);
        if (!rows?.length) return null;
        return (
          <details
            key={key}
            open={
              expanded ||
              (urgent && rows.some(urgent)) ||
              (!compact && (key === 'arrivals' || key === 'payments'))
            }
            className={
              compact
                ? 'group'
                : 'group border-b border-border'
            }
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <Icon className="size-4 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  {t(`taskGroups.${key}`)}
                  <span className="text-sm font-medium tabular-nums text-muted-foreground">
                    {rows.length}
                  </span>
                </span>
                <span className="block truncate text-sm text-muted-foreground group-open:hidden">
                  {summary(rows[0])}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 text-primary group-open:rotate-180"
              />
            </summary>
            <ul className="divide-y border-t px-4">{rows.map(renderItem)}</ul>
          </details>
        );
      })}
    </div>
  );
}
