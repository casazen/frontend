import { useEffect, useSyncExternalStore } from 'react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { PublicColorScheme } from '@/types';

export const PUBLIC_SITE_TOKENS_ATTRIBUTE = 'data-public-tokens';
export const PUBLIC_SITE_SCHEME_ATTRIBUTE = 'data-public-scheme';

export function usePublicSiteTokens(): boolean {
  return useFeatureFlags().flags.publicSiteTokens;
}

export function resolvePublicColorScheme(value: string | null | undefined): PublicColorScheme {
  return value === 'dark' ? 'dark' : 'light';
}

let activeScheme: PublicColorScheme = 'light';
const listeners = new Set<() => void>();

function setActiveScheme(scheme: PublicColorScheme) {
  if (activeScheme === scheme) return;
  activeScheme = scheme;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const readActiveScheme = () => activeScheme;

export function useActivePublicColorScheme(): PublicColorScheme {
  return useSyncExternalStore(subscribe, readActiveScheme, readActiveScheme);
}

/** The site of an org offers its scheme while it is on screen; leaving it brings back the light one of every other page. */
export function usePublishPublicColorScheme(scheme: PublicColorScheme | null | undefined): void {
  const resolved = resolvePublicColorScheme(scheme);
  useEffect(() => {
    setActiveScheme(resolved);
    return () => setActiveScheme('light');
  }, [resolved]);
}
