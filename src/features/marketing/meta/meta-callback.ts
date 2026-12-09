import type { MetaPublishOutcome } from '@/api/marketing-social.api';

// Registered with Meta as the exact redirect URI (`Social:Meta:RedirectUri` of the backend, strict mode): never change it.
export const META_CALLBACK_PATH = '/app/short-rent/crm/social/meta-callback';
export const META_SOCIAL_PAGE_PATH = '/app/short-rent/crm/social';
export const MARKETING_CAMPAIGNS_PATH = '/app/short-rent/crm/campaigns';

const CALLBACK_PARAMS = ['code', 'state', 'error', 'error_code', 'error_description', 'error_reason'] as const;
const RETURN_KEY = 'casazen.meta.returnTo';
const CHANNEL = 'casazen-meta-social';

export type MetaCallback = { kind: 'granted'; code: string; state: string } | { kind: 'refused' };

export interface MetaReturnState {
  metaPublish?: MetaPublishOutcome | null;
  metaConnected?: boolean;
}

// A refusal is an `error` (the host pressed «Annulla») or a code without its state, which cannot be completed.
export function readMetaCallback(params: URLSearchParams): MetaCallback | null {
  if (params.has('error')) return { kind: 'refused' };
  const code = params.get('code')?.trim();
  const state = params.get('state')?.trim();
  if (code && state) return { kind: 'granted', code, state };
  return code ? { kind: 'refused' } : null;
}

export function isMetaCallbackPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return path.toLowerCase() === META_CALLBACK_PATH;
}

// The code and the state are single-use secrets: they leave the address before anything else reads it (a login's returnTo, the history).
export function searchWithoutMetaCallback(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  if (!isMetaCallbackPath(pathname) || !CALLBACK_PARAMS.some((name) => params.has(name))) return search;
  for (const name of CALLBACK_PARAMS) params.delete(name);
  const kept = params.toString();
  return kept === '' ? '' : `?${kept}`;
}

// Only a page of the web app: the return path never sends the host to another site.
export function safeReturnPath(path: string | null | undefined): string | null {
  if (!path || path.length > 500 || path.includes('//')) return null;
  return /^\/app\/[A-Za-z0-9/_-]*(\?[A-Za-z0-9=&_\-.%]*)?$/.test(path) ? path : null;
}

// Kept in the tab only, for a login the host cancels: then the backend never learns where they came from.
export function rememberReturnPath(path: string): void {
  const safe = safeReturnPath(path);
  try {
    if (safe) sessionStorage.setItem(RETURN_KEY, safe);
  } catch {
    // Storage blocked: the callback page falls back to the social page.
  }
}

export function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return safeReturnPath(path);
  } catch {
    return null;
  }
}

// Facebook Login is the only place the browser is sent to from a «Pubblica».
export function isFacebookLoginUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && (parsed.hostname === 'www.facebook.com' || parsed.hostname === 'facebook.com');
  } catch {
    return false;
  }
}

export function openFacebookLogin(url: string, returnPath: string): boolean {
  if (!isFacebookLoginUrl(url)) return false;
  rememberReturnPath(returnPath);
  window.location.assign(url);
  return true;
}

// Other open tabs of the web app learn that the connection changed and read the status again.
export function announceMetaChange(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage('changed');
  channel.close();
}

export function onMetaChange(listener: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = () => listener();
  return () => channel.close();
}
