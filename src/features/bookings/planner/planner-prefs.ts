import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useMediaQuery } from '@/hooks/use-media-query';
import type { PlannerDensity } from './planner-model';

const DENSITY_KEY = 'casazen.planner.density';
const COLLAPSED_KEY = 'casazen.planner.collapsedGroups';
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // A browser that refuses the storage keeps the choice for this page only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The density is a choice of the person, kept on this browser. Compact needs a precise pointer: on a touch screen the planner
 * stays comfortable whatever was chosen, so a finger always has room.
 */
export function usePlannerDensity(): [PlannerDensity, (density: PlannerDensity) => void, boolean] {
  const finePointer = useMediaQuery('(pointer: fine)');
  const stored = useSyncExternalStore(subscribe, () => read(DENSITY_KEY), () => null);
  const set = useCallback((density: PlannerDensity) => write(DENSITY_KEY, density), []);
  const density: PlannerDensity = finePointer && stored === 'compact' ? 'compact' : 'comfortable';
  return [density, set, finePointer];
}

export function useCollapsedGroups(): [ReadonlySet<string>, (groupId: string) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(COLLAPSED_KEY) ?? '', () => '');
  const collapsed = useMemo(() => new Set(raw ? raw.split(',') : []), [raw]);
  const toggle = useCallback((groupId: string) => {
    const current = new Set((read(COLLAPSED_KEY) ?? '').split(',').filter(Boolean));
    if (current.has(groupId)) current.delete(groupId);
    else current.add(groupId);
    write(COLLAPSED_KEY, [...current].join(','));
  }, []);
  return [collapsed, toggle];
}
