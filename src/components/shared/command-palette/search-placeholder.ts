import type { AppContextKey } from '@/config/route-manifest';

export function searchPlaceholderKey(contextKey: AppContextKey | null | undefined): string {
  if (contextKey === 'admin') return 'admin.dashboard.search';
  if (contextKey === 'long-rent') return 'commandPalette.placeholderLongRent';
  return 'commandPalette.placeholder';
}
