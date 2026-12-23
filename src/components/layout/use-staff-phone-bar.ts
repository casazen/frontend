import { useLayoutEffect, useState } from 'react';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useAppShell } from './app-shell-context';

export const STAFF_PHONE_BAR_ID = 'staff-phone-bar';

/** The place in the top bar where a staff page writes its title on a phone; `null` everywhere else. */
export function useStaffPhoneBar(): HTMLElement | null {
  const staff = useAppShell()?.contextKey === 'admin';
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // The bar is drawn by the shell in the same commit: it can be looked up only once it is on the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBar(staff && isPhone ? document.getElementById(STAFF_PHONE_BAR_ID) : null);
  }, [staff, isPhone]);
  return bar;
}
