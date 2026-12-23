import { useEffect, useRef } from 'react';

/** Brings the part of the page an address asks for into view, and the focus with it, once that part is on the page. */
export function useScrollIntoView<T extends HTMLElement = HTMLDivElement>(active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!active) return;
    ref.current?.scrollIntoView?.({ block: 'start' });
    ref.current?.focus?.({ preventScroll: true });
  }, [active]);
  return ref;
}
