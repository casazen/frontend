import { isOctorateCallbackPath, searchWithoutOctorateCallback } from '@/features/integrations/octorate/octorate-callback';
import { isMetaCallbackPath, searchWithoutMetaCallback } from '@/features/marketing/meta/meta-callback';

// The pages a third party sends the host back to with `code` and `state`. Auth0 would take them for the end of its own login, and the
// guards must not carry them into a returnTo or a history state.
export function isOAuthCallbackPath(pathname: string): boolean {
  return isOctorateCallbackPath(pathname) || isMetaCallbackPath(pathname);
}

export function searchWithoutOAuthCallback(pathname: string, search: string): string {
  return searchWithoutMetaCallback(pathname, searchWithoutOctorateCallback(pathname, search));
}
