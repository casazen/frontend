import { useSyncExternalStore } from 'react';

const NONE: readonly string[] = [];
let order: readonly string[] = NONE;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => order;

/**
 * The bookings of the planner in the order they are drawn, top to bottom and then by arrival. The drawer is drawn by the shell,
 * outside the planner's tree, so the order is shared through this store and not through a context.
 */
export function setPlannerOrder(next: readonly string[]): void {
  if (next.length === order.length && next.every((id, index) => id === order[index])) return;
  order = next.length === 0 ? NONE : next;
  listeners.forEach((listener) => listener());
}

export function usePlannerOrder(): readonly string[] {
  return useSyncExternalStore(subscribe, read, read);
}

export function neighboursOf(ids: readonly string[], id: string): { previous: string | null; next: string | null } {
  const index = ids.indexOf(id);
  if (index < 0) return { previous: null, next: null };
  return { previous: ids[index - 1] ?? null, next: ids[index + 1] ?? null };
}
