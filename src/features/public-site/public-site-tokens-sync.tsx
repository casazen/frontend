import { useLayoutEffect } from 'react';
import {
  PUBLIC_SITE_SCHEME_ATTRIBUTE,
  PUBLIC_SITE_TOKENS_ATTRIBUTE,
  useActivePublicColorScheme,
  usePublicSiteTokens,
} from '@/features/public-site/public-site-tokens';

/**
 * Boards 39, 40 and 157–160: with `publicSiteTokens` the public pages wear the tokens of CasaZen. The mark goes on <html> because sheets,
 * popovers and dialogs of the public pages render in portals outside their root; the rules that read it are in `public-tokens.css`,
 * `supplier-site.css` and the stylesheets of the pages. The dark scheme of an org (board 125b) rides on the same mark and only with it.
 */
export function PublicSiteTokensSync() {
  const enabled = usePublicSiteTokens();
  const scheme = useActivePublicColorScheme();

  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const root = document.documentElement;
    root.setAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE, 'casazen');
    return () => root.removeAttribute(PUBLIC_SITE_TOKENS_ATTRIBUTE);
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled || scheme !== 'dark') return undefined;
    const root = document.documentElement;
    root.setAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE, 'dark');
    return () => root.removeAttribute(PUBLIC_SITE_SCHEME_ATTRIBUTE);
  }, [enabled, scheme]);

  return null;
}
