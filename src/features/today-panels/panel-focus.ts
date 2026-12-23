const CONTROL = 'input:not([type="hidden"]):not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]';

/** The part still to be filled in, marked with `data-panel-needed`, or the control inside it. */
export function neededControl(root: HTMLElement | null): HTMLElement | null {
  const needed = root?.querySelector<HTMLElement>('[data-panel-needed]');
  if (!needed) return null;
  return needed.matches(CONTROL) ? needed : needed.querySelector<HTMLElement>(CONTROL) ?? needed;
}

export function focusNeeded(root: HTMLElement | null): boolean {
  const control = neededControl(root);
  if (!control) return false;
  control.focus({ preventScroll: true });
  control.scrollIntoView?.({ block: 'center' });
  return true;
}
