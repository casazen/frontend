import { useLayoutEffect, useState } from 'react';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useLocation } from 'react-router-dom';
import { useAppShell } from './app-shell-context';
import { hasPhoneTitle, isPropertiesSection } from './properties-section';

export const PHONE_TITLE_BAR_ID = 'phone-title-bar';

/** The place in the top bar where a page of the staff console, of «Immobili», of a booking flow or of «Agenti AI» writes its title on a phone; `null` everywhere else. */
export function usePhoneTitleBar(): HTMLElement | null {
  const shell = useAppShell();
  const { pathname } = useLocation();
  const titled = shell?.contextKey === 'admin' || (shell !== null && (isPropertiesSection(pathname) || hasPhoneTitle(pathname)));
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // The bar is drawn by the shell in the same commit: it can be looked up only once it is on the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBar(titled && isPhone ? document.getElementById(PHONE_TITLE_BAR_ID) : null);
  }, [titled, isPhone]);
  return bar;
}
