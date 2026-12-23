export type NextKind = 'fill' | 'choose' | 'file' | 'tick' | 'press' | 'decide';

export interface NextControl {
  element: HTMLElement;
  kind: NextKind;
}

const FIELDS = 'input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"]), select, textarea, [role="combobox"]';
const NEEDED = '[required], [aria-required="true"], [aria-invalid="true"], [data-guide-required]';
const PRIMARY = 'button.cz-primary-action, a.cz-primary-action, button[type="submit"]';

export const isShown = (element: Element) => element.getClientRects().length > 0;
const isEnabled = (element: HTMLElement) => !element.matches(':disabled, [aria-disabled="true"], [readonly]');

function isMissing(element: HTMLElement): boolean {
  if (element.hasAttribute('data-guide-required') || element.getAttribute('aria-invalid') === 'true') return true;
  if (element instanceof HTMLInputElement && element.type === 'checkbox') return !element.checked;
  if (element.getAttribute('role') === 'checkbox') return element.getAttribute('aria-checked') !== 'true';
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return element.value.trim() === '';
  return element.getAttribute('role') === 'combobox' && element.hasAttribute('data-placeholder');
}

function kindOf(element: HTMLElement): NextKind {
  if (element.querySelector('input[type="file"]')) return 'file';
  if (element.matches('[type="checkbox"], [role="checkbox"]')) return 'tick';
  return element.matches('select, [role="combobox"]') ? 'choose' : 'fill';
}

const shownIn = (scope: HTMLElement, selector: string) =>
  [...(scope.matches(selector) ? [scope] : []), ...scope.querySelectorAll<HTMLElement>(selector)].filter(isShown);

/**
 * What the person has to touch next to finish the work of `scope`: the first field that is asked for and still empty (or refused), then the button that ends it; while
 * that button is off, the first empty field. A part with many buttons names the one to start from with `data-guide-step`. `null` when it cannot be told: a wrong hint is worse than none.
 */
export function nextControl(scope: HTMLElement, isDecision: boolean): NextControl | null {
  const needed = shownIn(scope, NEEDED).find((element) => isEnabled(element) && isMissing(element));
  if (needed) return { element: needed, kind: kindOf(needed) };

  const step = shownIn(scope, '[data-guide-step]').find(isEnabled);
  if (step) return { element: step, kind: 'press' };

  const buttons = shownIn(scope, PRIMARY);
  if (buttons.some((button) => button.getAttribute('aria-busy') === 'true')) return null;
  const primary = buttons.find(isEnabled);
  if (primary) {
    return isDecision && primary !== scope && primary.parentElement ? { element: primary.parentElement, kind: 'decide' } : { element: primary, kind: 'press' };
  }
  if (buttons.length > 0) {
    const empty = shownIn(scope, FIELDS).find((element) => isEnabled(element) && isMissing(element));
    return empty ? { element: empty, kind: kindOf(empty) } : null;
  }
  const controls = shownIn(scope, 'button, a[href]').filter(isEnabled);
  return controls.length === 1 && !isDecision ? { element: controls[0], kind: 'press' } : null;
}
