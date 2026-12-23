import { useLayoutEffect, useRef, type RefObject } from 'react';

const MOVE: KeyframeAnimationOptions = { duration: 400, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' };

/** Cards slide to their new place when the order changes, only where the app plays its entrances (`html[data-motion]`). */
export function useCardMoves(list: RefObject<HTMLElement | null>, order: string): void {
  const places = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const cards = [...(list.current?.querySelectorAll<HTMLElement>('[data-card]') ?? [])];
    const next = new Map(cards.map((card) => [card.dataset.card ?? '', card.getBoundingClientRect()]));
    if ('motion' in document.documentElement.dataset && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const card of cards) {
        const before = places.current.get(card.dataset.card ?? '');
        const after = next.get(card.dataset.card ?? '');
        if (!before || !after || (before.x === after.x && before.y === after.y)) continue;
        card.animate([{ transform: `translate(${before.x - after.x}px, ${before.y - after.y}px)` }, { transform: 'none' }], MOVE);
      }
    }
    places.current = next;
  }, [list, order]);
}
