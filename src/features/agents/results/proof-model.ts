import type { AgentRunStep } from '@/types/agents.types';

type Proof = AgentRunStep['proof'][number];

/** What a specialist leaves behind is an address of CasaZen: the page says which result it is, and the address which one. */
export type AgentResult =
  | { kind: 'bookings'; url: string; query: string }
  | { kind: 'statement'; url: string; ownerId: string; period: string }
  /** The transfers of a month: of one owner, or of all of them. */
  | { kind: 'payouts'; url: string; ownerId: string | null; period: string }
  | { kind: 'compliance'; url: string }
  | { kind: 'home'; url: string; propertyId: string }
  /** A file: `from` and `to` are its first and last month, when the address says them. */
  | { kind: 'report'; url: string; name: string; search: string; from: string | null; to: string | null; format: string | null };

export interface AgentReceipt {
  connectionId: string;
  fileName: string;
}

const HERE = 'https://casazen.invalid';
const ID = '[0-9a-f]{8}-?(?:[0-9a-f]{4}-?){3}[0-9a-f]{12}';
const HOME = new RegExp(`^/app/short-rent/properties/(${ID})$`, 'i');
const RECEIPT = new RegExp(`^(?:/api/agents/portals/)?(${ID})/(?:receipts/)?([^/?#]+)$`, 'i');
const OWNERS_MONTH = /^\/app\/(?:account\/owner-close|short-rent\/monthly-close)\/(statement|payouts)$/;
const REPORT = /^\/api\/agents\/reports\/([a-z][a-z0-9-]{0,60})$/;
const FORMATS: ReadonlySet<string> = new Set(['xlsx', 'csv', 'pdf']);
const PERIOD = /^\d{4}-(?:0[1-9]|1[0-2])$/;

/** The address, only when it is a page of CasaZen. */
function pageOf(url: string): URL | null {
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  try {
    const page = new URL(url, HERE);
    return page.origin === HERE ? page : null;
  } catch {
    return null;
  }
}

export function resultOf({ url }: Proof): AgentResult | null {
  const page = pageOf(url);
  if (!page) return null;
  const { pathname, search, searchParams } = page;
  if (pathname === '/app/short-rent/bookings') return { kind: 'bookings', url, query: search };
  if (pathname === '/app/short-rent/compliance') return { kind: 'compliance', url };
  const report = REPORT.exec(pathname);
  if (report) {
    const month = (name: string) => { const value = searchParams.get(name) ?? ''; return PERIOD.test(value) ? value : null; };
    const format = searchParams.get('format')?.toLowerCase() ?? '';
    return { kind: 'report', url, name: report[1], search, from: month('from'), to: month('to'), format: FORMATS.has(format) ? format : null };
  }
  const home = HOME.exec(pathname);
  // A tab of the home is one more way into the same page, not another home.
  if (home) return search ? null : { kind: 'home', url, propertyId: home[1] };
  const month = OWNERS_MONTH.exec(pathname);
  const ownerId = searchParams.get('owner');
  const period = searchParams.get('period') ?? '';
  if (!month || !PERIOD.test(period)) return null;
  if (month[1] === 'payouts') return { kind: 'payouts', url, ownerId, period };
  return ownerId ? { kind: 'statement', url, ownerId, period } : null;
}

/** The receipts stay in the connection of their site: the step only names them. */
export function receiptOf({ kind, url }: Proof): AgentReceipt | null {
  if (kind !== 'portalReceipt') return null;
  const found = RECEIPT.exec(url);
  if (!found) return null;
  try {
    return { connectionId: found[1], fileName: decodeURIComponent(found[2]) };
  } catch {
    return null;
  }
}

// The jobs already done keep the address of the calendar of their day.
const CALENDAR_OF_BEFORE = '/app/short-rent/calendar';
const CALENDAR = '/app/short-rent/bookings/calendar';

const PAGES = [
  { label: 'booking', path: new RegExp(`^/app/short-rent/bookings/${ID}$`, 'i') },
  { label: 'calendar', path: /^\/app\/short-rent\/bookings\/calendar$/ },
  { label: 'campaigns', path: /^\/app\/short-rent\/crm\/campaigns$/ },
  { label: 'guestGroups', path: /^\/app\/short-rent\/crm\/segments$/ },
  { label: 'approvals', path: /^\/app\/short-rent\/approval-queue$/ },
  { label: 'guide', path: /^\/app\/short-rent\/settings\/house-guide$/ },
  { label: 'prices', path: new RegExp(`^/app/short-rent/properties/${ID}/pricing$`, 'i') },
  { label: 'homeData', path: new RegExp(`^/app/short-rent/properties/${ID}/edit$`, 'i') },
  { label: 'homeActivation', path: new RegExp(`^/app/short-rent/properties/${ID}/activation$`, 'i') },
  { label: 'homeDocuments', path: HOME, tab: 'documents' },
  { label: 'homeChannels', path: HOME, tab: 'ical' },
  { label: 'home', path: HOME },
] as const;

export interface ProofLink {
  url: string;
  label: (typeof PAGES)[number]['label'] | 'payment' | 'photo' | 'proof';
}

/** An address that can be opened, with the name of what is there; `null` for anything else, and for a result: it has its own card, with its own way in. */
export function linkOf(proof: Proof): ProofLink | null {
  const { kind } = proof;
  const url = proof.url === CALENDAR_OF_BEFORE ? CALENDAR : proof.url;
  if (kind === 'photo' && (/^https:\/\//i.test(url) || pageOf(url))) return { url, label: 'photo' };
  if (/^https:\/\//i.test(url)) return { url, label: 'proof' };
  const page = pageOf(url);
  // What is under `/api` answers only to a request that carries the session: as a link it would open an error.
  if (!page || page.pathname.startsWith('/api/')) return null;
  if (resultOf(proof)) return null;
  if (kind === 'payment') return { url, label: 'payment' };
  const known = PAGES.find((one) => one.path.test(page.pathname) && (!('tab' in one) || one.tab === page.searchParams.get('tab')));
  return { url, label: known?.label ?? 'proof' };
}

/** The results of a job, each one once, the last first: that is the one the person waits for. */
export function resultsOf(steps: readonly Pick<AgentRunStep, 'proof'>[]): AgentResult[] {
  const results = new Map<string, AgentResult>();
  for (const { proof } of [...steps].reverse()) {
    for (const one of proof) {
      const result = resultOf(one);
      if (result && !results.has(result.url)) results.set(result.url, result);
    }
  }
  return [...results.values()];
}
