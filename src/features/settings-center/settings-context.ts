import type { AppContextKey } from '@/config/route-manifest';

const SETTINGS_CONTEXTS: AppContextKey[] = ['short-rent', 'account', 'long-rent'];

/** The area whose shell frames Impostazioni: the one the user works in, else short rent, else the administration. */
export function pickSettingsContext(available: readonly AppContextKey[], active: AppContextKey | null): AppContextKey | null {
  if (active && SETTINGS_CONTEXTS.includes(active) && available.includes(active) && active !== 'account') return active;
  return SETTINGS_CONTEXTS.find((context) => available.includes(context)) ?? null;
}
