import { withoutPaymentReturn } from './tourist-tax-model';

// The short side of a phone screen stays under 600 CSS pixels in both orientations; a tablet, a laptop or a desktop does not.
const PHONE_SHORT_SIDE_PX = 600;

export function isPhone(win: Pick<Window, 'matchMedia' | 'screen'>): boolean {
  const touchFirst = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
  return touchFirst && Math.min(win.screen.width, win.screen.height) < PHONE_SHORT_SIDE_PX;
}

// The phone starts the check-in from the first step: the place in the steps (`resume`) and what a payment left in the address stay on this device.
export function phoneHandoffUrl(href: string): string {
  const url = new URL(href);
  const params = withoutPaymentReturn(url.searchParams) ?? new URLSearchParams(url.searchParams);
  params.delete('resume');
  url.search = params.toString();
  url.hash = '';
  return url.toString();
}
