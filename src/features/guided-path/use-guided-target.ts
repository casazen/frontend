import { useEffect, useState, type RefObject } from 'react';
import { GUIDES, type GuideKey } from './guides';
import { isShown, nextControl, type NextControl } from './next-control';

export type GuidedState = 'looking' | 'found' | 'left' | 'missing';

interface GuidedTarget {
  state: GuidedState;
  next: NextControl | null;
}

const CHECK_MS = 200;
const GIVE_UP_MS = 10_000;
/** The page is still loading around the control: it is kept in view until it settles, unless the person has started to move. */
const FOLLOW_MS = 4_000;
const GAP = 12;
const ACTIVE = 'data-guide-active';
const NEXT = 'data-guide-next';
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]):not([type="file"]), select:not([disabled]), textarea:not([disabled])';
const MOVES = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

const openDialog = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].filter(isShown).at(-1);
const isChoosing = () => [...document.querySelectorAll('[role="listbox"], [role="menu"]')].some(isShown);
const isTyped = (element: HTMLElement) => element.matches('input, textarea');
/** Putting the cursor in a field opens the keyboard of a phone over the page the person has just arrived on. */
const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

function targetOf(markers: string): HTMLElement | undefined {
  for (const marker of markers.split(' ')) {
    const target = [...document.querySelectorAll<HTMLElement>(`[data-guide~="${marker}"]`)].find(isShown);
    if (target) return target;
  }
  return undefined;
}

function bringIntoView(element: HTMLElement, banner: HTMLElement | null) {
  element.style.scrollMarginTop = `${(banner?.offsetHeight ?? 0) + GAP}px`;
  element.scrollIntoView?.({ block: 'start' });
}

/** Out of the part of the screen a person reads first: above the banner, or in the last third. */
function isAway(element: HTMLElement, banner: HTMLElement | null): boolean {
  const { top } = element.getBoundingClientRect();
  return top < (banner?.getBoundingClientRect().bottom ?? 0) || top > window.innerHeight * 0.66;
}

function focusOn(element: HTMLElement) {
  const control = element.matches(FOCUSABLE) ? element : element.querySelector<HTMLElement>(FOCUSABLE);
  if (control && !(isTyped(control) && isTouch())) control.focus({ preventScroll: true });
}

/** Finds the control the work of the address is done with, once the page has it, puts it in front of the person and marks it, with the field or the button to touch next. */
export function useGuidedTarget(key: GuideKey, bannerRef: RefObject<HTMLElement | null>): GuidedTarget {
  const [state, setState] = useState<GuidedState>('looking');
  const [next, setNext] = useState<NextControl | null>(null);

  useEffect(() => {
    const guide = GUIDES[key];
    const inDialog = 'dialog' in guide;
    const started = Date.now();
    let foundAt = 0;
    let moved = false;
    let marked: HTMLElement | undefined;
    let pointed: NextControl | null = null;
    let entered: HTMLElement | undefined;

    const pointAt = (found: NextControl | null) => {
      if (found?.element === pointed?.element && found?.kind === pointed?.kind) return;
      pointed?.element.removeAttribute(NEXT);
      found?.element.setAttribute(NEXT, '');
      pointed = found;
      setNext(found);
    };
    const pointIn = (scope: HTMLElement) => {
      const found = isChoosing() ? null : nextControl(scope, 'decision' in guide);
      // Still writing in the field: the hint goes on to the button, never to another field under the person's fingers.
      if (pointed && found && found.kind !== 'press' && pointed.element === document.activeElement && isTyped(pointed.element) && scope.contains(pointed.element)) return;
      pointAt(found);
    };

    const unmark = () => {
      marked?.removeAttribute(ACTIVE);
      if (marked) marked.style.scrollMarginTop = '';
      marked = undefined;
    };
    const onMove = () => { moved = true; };

    const check = () => {
      const now = Date.now();
      const dialog = openDialog();
      if (inDialog && dialog) {
        foundAt ||= now;
        setState('found');
        pointIn(dialog);
        if (dialog !== entered && pointed && !moved) {
          entered = dialog;
          pointed.element.scrollIntoView?.({ block: 'nearest' });
          focusOn(pointed.element);
        }
        return;
      }
      const target = targetOf(guide.marker);
      if (target !== marked) unmark();
      if (!target) {
        pointAt(null);
        if (foundAt) setState('left');
        else if (now - started > GIVE_UP_MS && !document.querySelector('main [aria-busy="true"]')) setState('missing');
        return;
      }
      const first = !foundAt;
      foundAt ||= now;
      if (!marked) {
        marked = target;
        target.setAttribute(ACTIVE, '');
      }
      setState('found');
      pointIn(dialog ?? target);
      if (moved || (dialog && !dialog.contains(target))) return;
      if (first || (now - foundAt < FOLLOW_MS && isAway(target, bannerRef.current))) bringIntoView(target, bannerRef.current);
      if (first) focusOn(pointed?.element ?? target);
    };

    for (const name of MOVES) window.addEventListener(name, onMove, { passive: true });
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      for (const name of MOVES) window.removeEventListener(name, onMove);
      unmark();
      pointAt(null);
    };
  }, [key, bannerRef]);

  return { state, next };
}
