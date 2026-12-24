import { useEffect, useRef, useState } from 'react';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';

export interface OneByOneFailure<T> {
  item: T;
  error: unknown;
}

export interface OneByOneRun<T> {
  total: number;
  current: number;
  done: number;
  failures: OneByOneFailure<T>[];
  stopped: boolean;
  finished: boolean;
}

/** Runs what the person confirmed, one item after the other. Leaving the page stops before the next item, never halfway through one. */
export function useOneByOne<T>(run: (item: T) => Promise<unknown>, stopsOn: (error: unknown) => boolean = () => false) {
  const [state, setState] = useState<OneByOneRun<T> | null>(null);
  const left = useRef(false);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const start = async (items: readonly T[]) => {
    const progress: OneByOneRun<T> = { total: items.length, current: 0, done: 0, failures: [], stopped: false, finished: false };
    for (const item of items) {
      if (left.current) return;
      progress.current += 1;
      setState({ ...progress });
      try {
        await run(item);
        progress.done += 1;
      } catch (error) {
        progress.failures = [...progress.failures, { item, error: withoutRequest(error) }];
        if (stopsOn(error)) {
          progress.stopped = true;
          break;
        }
      }
    }
    if (!left.current) setState({ ...progress, finished: true });
  };

  return { state, start, reset: () => setState(null), running: state !== null && !state.finished };
}
