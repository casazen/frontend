import { useCallback, useState, type ReactNode } from 'react';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { panelOf, type PanelDef } from './panel-registry';
import { PanelSheet } from './panel-sheet';

interface TodayPanelOptions {
  /** The work in the order of the cards: «Avanti» follows it. */
  items: readonly WorkItem[];
  today: string;
  calendar?: HostCalendarResponse;
  phone: boolean;
  /** What a card without a panel does. */
  onDetails: (item: WorkItem) => void;
}

export interface TodayPanelControl {
  of: (item: WorkItem) => PanelDef | undefined;
  open: (item: WorkItem) => void;
  openId?: string;
  element: ReactNode;
}

interface OpenPanel {
  item: WorkItem;
  /** The order when the panel opened: the activity leaves the list as soon as it is done. */
  order: readonly string[];
}

export function nextAfter(items: readonly WorkItem[], order: readonly string[], currentId: string, done: ReadonlySet<string>): WorkItem | undefined {
  const left = items.filter(({ row }) => row.id !== currentId && !done.has(row.id));
  const from = order.indexOf(currentId);
  return left.find(({ row }) => order.indexOf(row.id) > from) ?? left[0];
}

export function useTodayPanel({ items, today, calendar, phone, onDetails }: TodayPanelOptions): TodayPanelControl {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const [opened, setOpened] = useState<OpenPanel | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const of = useCallback((item: WorkItem) => panelOf(item, { can: hasPermission, flags }), [hasPermission, flags]);
  const open = useCallback((item: WorkItem) => {
    if (of(item)) setOpened({ item, order: items.map(({ row }) => row.id) });
    else {
      setOpened(null);
      onDetails(item);
    }
  }, [of, items, onDetails]);
  const close = useCallback(() => setOpened(null), []);

  const def = opened ? of(opened.item) : undefined;
  const next = opened ? nextAfter(items, opened.order, opened.item.row.id, done) : undefined;
  return {
    of,
    open,
    openId: opened?.item.row.id,
    element: opened && def ? (
      <PanelSheet item={opened.item} def={def} today={today} calendar={calendar} phone={phone} next={next} onClose={close} onNext={() => next && open(next)}
        onDone={() => setDone((ids) => new Set([...ids, opened.item.row.id]))} />
    ) : null,
  };
}
