import type { AppContextKey } from '@/config/route-manifest';

const SETTINGS_CONTEXTS: AppContextKey[] = ['short-rent', 'account', 'long-rent'];

/** The area the user works in, else short rent, else the administration: personal preferences and the workspace view belong to it. */
export function pickSettingsContext(available: readonly AppContextKey[], active: AppContextKey | null): AppContextKey | null {
  if (active && SETTINGS_CONTEXTS.includes(active) && available.includes(active)) return active;
  return SETTINGS_CONTEXTS.find((context) => available.includes(context)) ?? null;
}
