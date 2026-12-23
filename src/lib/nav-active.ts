import type { RouteManifestEntry } from '@/config/route-manifest';

const EXACT_MATCH_PATHS = new Set(['/app/short-rent', '/app/long-rent', '/app/admin', '/app/account']);

/** Pages in no menu that keep lit the entry they are opened from. */
const OPENED_FROM: Record<string, string> = {
  '/app/admin/invite-qr': '/app/admin/suppliers/invite',
  '/app/admin/profile': '/app/admin/settings',
};

function matchesPathname(pathname: string, entry: RouteManifestEntry): boolean {
  if (pathname === entry.path) return true;
  if (EXACT_MATCH_PATHS.has(entry.path)) return false;
  return pathname.startsWith(`${entry.path}/`);
}

/**
 * The entry of the menu that stands for the open page, or `undefined` when none does.
 *
 * `navEntries` holds the entries of the menus and the pages that hang from them (`navParent`). The most specific entry
 * wins, so a parent route (Prenotazioni) does not stay selected when a more specific sibling matches (Calendario under
 * /bookings/calendar). A page that hangs from an entry (Alloggiati from Adempimenti) stands for that entry, which is the
 * one highlighted; when the entry it hangs from is not among `navEntries`, the page stands for itself.
 */
export function resolveActiveNavEntry(
  pathname: string,
  navEntries: RouteManifestEntry[],
): RouteManifestEntry | undefined {
  const page = OPENED_FROM[pathname] ?? pathname;
  let best: RouteManifestEntry | undefined;
  for (const entry of navEntries) {
    if (matchesPathname(page, entry) && (!best || entry.path.length > best.path.length)) {
      best = entry;
    }
  }
  // An entry of the menu stands for itself even when it is a tab of another one too (Richieste ospiti, of the Cruscotto).
  while (best?.navParent && best.navPlacement === undefined) {
    const parentPath: string = best.navParent;
    const parent = navEntries.find(entry => entry.path === parentPath);
    if (!parent) break;
    best = parent;
  }
  return best;
}

export function isNavEntryActive(
  pathname: string,
  entry: RouteManifestEntry,
  navEntries: RouteManifestEntry[],
): boolean {
  return resolveActiveNavEntry(pathname, navEntries)?.path === entry.path;
}
