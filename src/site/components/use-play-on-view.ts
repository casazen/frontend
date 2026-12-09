import { useEffect, type RefObject } from 'react';

/**
 * The entrance animations of the site are CSS keyed on `[data-play]`, which the server HTML already carries: without JavaScript a
 * scene plays on load, and under reduced motion it stands finished. A scene that loads below the fold would play where nobody sees
 * it (on a phone even the hero's desk sits under the call to action): it loses the attribute at once, which shows it finished while
 * it is still off screen, and gets it back when its top rises past the bottom quarter of the viewport. With `each`, the matching
 * descendants wait one by one instead (cards that on a phone stand one under the other).
 */
export function usePlayOnView(ref: RefObject<HTMLElement | null>, each?: string) {
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const targets = each ? Array.from(root.querySelectorAll<HTMLElement>(each)) : [root];
    const fold = window.innerHeight * 0.75;
    const waiting = targets.filter((target) => target.getBoundingClientRect().top >= fold);
    if (waiting.length === 0) return;
    for (const target of waiting) target.removeAttribute('data-play');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute('data-play', '');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -25% 0px' },
    );
    for (const target of waiting) observer.observe(target);
    return () => {
      observer.disconnect();
      for (const target of waiting) target.setAttribute('data-play', '');
    };
  }, [ref, each]);
}
