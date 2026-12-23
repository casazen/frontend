import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { ArrowDown } from 'lucide-react';
import type { NextControl } from './next-control';

const EDGE = 8;
const GAP = 8;

/** Covered by a dialog or a bar, or scrolled out of its own box: the label would hang over something else. */
function isCovered(element: HTMLElement): boolean {
  const { left, top, width, height } = element.getBoundingClientRect();
  const over = document.elementFromPoint?.(left + width / 2, top + Math.min(height / 2, 20));
  return over !== undefined && (over === null || !(element.contains(over) || over.contains(element)));
}

/** The part of the screen under the bar of a phone is not seen. */
function visibleBottom(): number {
  const bar = document.querySelector('.workspace-mobile-nav');
  const top = bar?.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
  return Math.min(top, window.innerHeight);
}

/** The label pinned to the field or the button to touch next. It never takes the pointer: the person works under it. */
export function GuideHint({ next }: { next: NextControl }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { element, kind } = next;
  const [isFurtherDown, setFurtherDown] = useState(false);
  const inDialog = element.closest('[role="dialog"], [role="alertdialog"]') !== null;

  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      const hint = ref.current;
      if (hint) {
        const box = element.getBoundingClientRect();
        const further = element.isConnected && box.height > 0 && box.top + Math.min(box.height, 24) > visibleBottom();
        setFurtherDown(further);
        const hidden = !element.isConnected || further || isCovered(element);
        const below = box.top - hint.offsetHeight - GAP < EDGE;
        // On the right end of a field: its own label is on the left, above it.
        const left = kind === 'press' ? box.left + (box.width - hint.offsetWidth) / 2 : box.right - hint.offsetWidth;
        hint.style.visibility = hidden ? 'hidden' : 'visible';
        hint.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - hint.offsetWidth - EDGE))}px`;
        hint.style.top = `${below ? box.bottom + GAP : box.top - hint.offsetHeight - GAP}px`;
        hint.dataset.below = String(below);
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [element, kind]);

  return createPortal(
    <>
      <div ref={ref} aria-hidden="true" data-testid="guide-hint" data-kind={kind}
        className="group pointer-events-none fixed z-[60] rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground shadow-lg">
        {t(`guidedPath.hint.${kind}`)}
        <span className="absolute -bottom-1 right-6 size-2.5 rotate-45 bg-primary group-data-[kind=press]:right-1/2 group-data-[kind=press]:translate-x-1/2 group-data-[below=true]:-top-1 group-data-[below=true]:bottom-auto" />
      </div>
      {isFurtherDown ? (
        // Over a dialog it is only a sign: a press outside a dialog closes it.
        <button type="button" tabIndex={-1} aria-hidden="true" data-testid="guide-further" onClick={() => element.scrollIntoView({ block: 'center' })}
          className={cn('fixed bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px)+0.75rem)] left-1/2 z-[60] inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-lg lg:bottom-6', inDialog && 'pointer-events-none')}>
          {t('guidedPath.hint.further')}<ArrowDown aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </>,
    document.body,
  );
}
