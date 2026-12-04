import type { LucideIcon } from 'lucide-react';
import { CalendarDays, FileSignature, FileText, Home, Inbox, Store, User, Wrench } from 'lucide-react';
import {
  GLOBAL_SEARCH_MAX_QUERY_LENGTH,
  GLOBAL_SEARCH_MIN_QUERY_LENGTH,
  searchApi,
  type GlobalSearchHit,
} from '@/api/search.api';
import { FISCAL_DOCUMENTS_PATH } from '@/features/fiscal/documents/document-paths';
import type { CommandContext, CommandItem, CommandKind, RemoteCommandSource } from '../types';
import { openablePage } from './availability';

interface Destination {
  kind: CommandKind;
  idPrefix: string;
  pattern: string;
  icon: LucideIcon;
  path: (id: string) => string;
}

const withId = (pattern: string) => (id: string) => pattern.replace(/:[A-Za-z]+/, encodeURIComponent(id));

function destination(kind: CommandKind, idPrefix: string, pattern: string, icon: LucideIcon, path = withId(pattern)): Destination {
  return { kind, idPrefix, pattern, icon, path };
}

/**
 * Where each answer of `GET /api/search` opens. The server says the area and the kind (`destination`), the app owns the address. The ids of
 * properties, bookings and guests are the ones of the objects already loaded (`objects.ts`), so a row the palette already shows is not added twice.
 */
const DESTINATIONS: Readonly<Record<string, Destination>> = {
  'short-rent.property': destination('property', 'property', '/app/short-rent/properties/:id', Home),
  'long-rent.property': destination('property', 'property', '/app/long-rent/properties/:id', Home),
  'short-rent.booking': destination('booking', 'booking', '/app/short-rent/bookings/:id', CalendarDays),
  'short-rent.guest': destination('guest', 'guest', '/app/short-rent/guests/:id', User),
  'long-rent.lease': destination('lease', 'lease', '/app/long-rent/leases/:id', FileSignature),
  'short-rent.service-request': destination('serviceRequest', 'service-request', '/app/short-rent/interventions/:id', Wrench),
  'long-rent.service-request': destination('serviceRequest', 'service-request', '/app/long-rent/service-requests/:id', Wrench),
  'short-rent.supplier': destination('supplier', 'supplier', '/app/short-rent/marketplace/suppliers/:orgId', Store),
  'supplier.request': destination('serviceRequest', 'supplier-request', '/app/supplier/inbox/:id', Inbox),
  'short-rent.fiscal-document': destination(
    'invoice',
    'invoice',
    FISCAL_DOCUMENTS_PATH,
    FileText,
    (id) => `${FISCAL_DOCUMENTS_PATH}?document=${encodeURIComponent(id)}`,
  ),
};

function itemOf(hit: GlobalSearchHit, context: CommandContext): CommandItem | null {
  const target = DESTINATIONS[hit.destination];
  const title = hit.title?.trim();
  if (!target || !hit.id || !title) return null;
  // The server answers with what the person may read; the page must also be one the app would open for them (area, permissions, flag).
  const page = openablePage(context, target.pattern);
  if (!page) return null;
  return {
    id: `${target.idPrefix}:${hit.id}`,
    kind: target.kind,
    label: title,
    subtitle: hit.subtitle?.trim() || undefined,
    icon: target.icon,
    to: target.path(hit.id),
    area: page.context,
  };
}

export function serverItems(hits: readonly GlobalSearchHit[], context: CommandContext): CommandItem[] {
  return hits.map((hit) => itemOf(hit, context)).filter((item): item is CommandItem => item !== null);
}

export const serverSearchSource: RemoteCommandSource = {
  minChars: GLOBAL_SEARCH_MIN_QUERY_LENGTH,
  search: async (query, { signal, context }) => {
    if (query.length > GLOBAL_SEARCH_MAX_QUERY_LENGTH) return [];
    const answer = await searchApi.search(query, { signal });
    return serverItems(
      (answer.groups ?? []).flatMap((group) => group.items ?? []),
      context,
    );
  },
};
