import type { AgentPortal, AgentPortalAccess, AgentPortalQuestionKind, AgentPortalSite, AgentPortalSites, AgentPriceProposal, AgentQuestionInput, AgentRunDetail, AgentRunSummary } from '../types/agents.types';
import type { CalendarChangePreview, CalendarChangeRequest } from '../types/calendar-changes.types';
import { AGENTS_NOW, ANNA, CLEANING_FLOW, ME } from './agents-fixtures';

/** The sites of the boards 27–34, in the shapes of the API: shared by the component tests and by the demo suite. */
const id = (tail: string) => `30000000-0000-4000-8000-0000000000${tail}`;
export const HOMES_EMILIA = ['Casa Portico (TEST)', 'Casa Due Torri (TEST)', 'Loft Navile (TEST)', 'Casa Savena (TEST)'].map((name, index) => ({ id: id(`1${index}`), name, regionCode: 'EMR' }));
export const HOMES_VENETO = ['Casa Laguna (TEST)', 'Casa Rialto (TEST)', 'Loft Adige (TEST)'].map((name, index) => ({ id: id(`2${index}`), name, regionCode: 'VEN' }));

const ISTAT_READ = { key: 'istat-month', name: 'Invii ISTAT', kind: 'read' as const, period: 'month' as const, dueDay: null, inputs: [], allowed: true };
const ISTAT_SEND = { key: 'istat-send', name: 'Invio ISTAT del mese', kind: 'submit' as const, period: 'month' as const, dueDay: 10, inputs: [], allowed: false };
const SITE = { country: 'IT', verified: true, usable: true, canAskOffice: false } as const;

export const EMILIA_SITE: AgentPortalSite = {
  ...SITE, key: 'istat-emilia', name: 'Presenze turistiche Emilia-Romagna (TEST)', office: 'Ufficio regionale (TEST)', regions: ['08'], access: ['password'], operations: [ISTAT_READ], canAskOffice: true,
};
export const VENETO_SITE: AgentPortalSite = {
  ...SITE, key: 'istat-veneto', name: 'Presenze turistiche Veneto (TEST)', office: 'Ufficio regionale (TEST)', regions: ['05'], access: ['assisted', 'spidAutomatic'], operations: [ISTAT_READ, ISTAT_SEND],
};
export const CODE_SITE: AgentPortalSite = {
  ...SITE, key: 'invoices', name: 'Sito delle bollette (TEST)', office: 'Assistenza (TEST)', regions: [], access: ['otpSms', 'assisted'], operations: [{ ...ISTAT_READ, key: 'bills', name: 'Bollette del mese' }],
};

export const PORTAL_SITES: AgentPortalSites = {
  sites: [EMILIA_SITE],
  spidProviders: [{ key: 'provider-test', name: 'Gestore SPID (TEST)', automatic: true }, { key: 'provider-hand', name: 'Altro gestore (TEST)', automatic: false }],
  consents: {
    codes: { version: 'codes-2026-12-24', text: 'Autorizzo CasaZen a usare la password e i codici di questo sito solo per i lavori che ho scelto.' },
    spid: { version: 'spid-2026-12-24', text: 'Lo SPID è mio e autorizzo CasaZen a usarlo per questo sito.' },
  },
  ready: true,
  spidReady: true,
};

const PORTAL: AgentPortal = {
  id: id('01'), portalKey: EMILIA_SITE.key, portalName: EMILIA_SITE.name, label: EMILIA_SITE.name, propertyIds: HOMES_EMILIA.map((home) => home.id), accessKind: 'password', status: 'connected',
  sessionExpiresAt: null, consentTextVersion: null, consentAt: null, lastCheckAt: AGENTS_NOW, lastErrorCode: null, lastErrorText: null, nextNeededAt: null, hasCredentials: true, hasOtpSecret: false,
  holder: ME, delegate: null, spidProvider: null, codeEmail: null, codePhone: null, codeExpiresAt: null, assistedExpiresAt: null, operations: [ISTAT_READ], report: null,
};

export const EMILIA_CONNECTED: AgentPortal = {
  ...PORTAL,
  report: { at: AGENTS_NOW, found: HOMES_EMILIA.map((home) => ({ id: home.id, name: home.name })), missing: [], unknown: 0, checks: [{ operation: ISTAT_READ.key, name: ISTAT_READ.name, period: '2026-11', ok: true, reason: null }] },
};
export const EMILIA_TESTING: AgentPortal = { ...PORTAL, status: 'testing', lastCheckAt: null };
export const EMILIA_WAITS_OFFICE: AgentPortal = { ...PORTAL, status: 'draft', hasCredentials: false, lastErrorCode: 'portal.credentials_requested', lastErrorText: "Aspetto la risposta dell'ufficio." };
export const EMILIA_REJECTED: AgentPortal = { ...PORTAL, status: 'blocked', lastErrorCode: 'portal.password_rejected', lastErrorText: 'Il sito non accetta più la password.' };
export const EMILIA_DOWN: AgentPortal = { ...PORTAL, status: 'draft', lastErrorCode: 'portal.site_down', lastErrorText: 'Il sito non risponde.' };
export const EMILIA_CLOSED: AgentPortal = { ...PORTAL, status: 'revoked', hasCredentials: false };

export const VENETO_CONNECTED: AgentPortal = {
  ...PORTAL, id: id('02'), portalKey: VENETO_SITE.key, portalName: VENETO_SITE.name, label: VENETO_SITE.name, propertyIds: HOMES_VENETO.map((home) => home.id), accessKind: 'assisted', hasCredentials: false,
  nextNeededAt: '2027-01-10T00:00:00Z', operations: [ISTAT_READ, { ...ISTAT_SEND, allowed: true }],
};
export const VENETO_FILED: AgentPortal = { ...VENETO_CONNECTED, nextNeededAt: '2027-02-10T00:00:00Z' };
export const VENETO_SPID: AgentPortal = { ...VENETO_CONNECTED, accessKind: 'spidAutomatic', hasCredentials: true, spidProvider: 'provider-test', consentTextVersion: 'spid-2026-12-24' };
export const VENETO_SPID_OF_ANNA: AgentPortal = { ...VENETO_SPID, holder: ANNA };

/** The code came to the person: the site waits for it until the given moment. */
export const codeAsked = (codeExpiresAt: string | null, more: Partial<AgentPortal> = {}): AgentPortal => ({
  ...PORTAL, id: id('03'), portalKey: CODE_SITE.key, portalName: CODE_SITE.name, label: CODE_SITE.name, accessKind: 'otpSms', status: 'testing', lastErrorCode: 'portal.code_needed',
  lastErrorText: 'Il sito chiede un codice.', codePhone: '+39 000 000 0000', codeExpiresAt, ...more,
});

export const PORTAL_ACCESSES: AgentPortalAccess[] = [
  { id: 'access-1', kind: 'read', outcome: 'ok', reasonCode: null, text: 'Letti gli invii di novembre', at: '2026-12-26T07:05:00Z', runId: null, by: null },
  { id: 'access-2', kind: 'login', outcome: 'rejected', reasonCode: 'portal.password_rejected', text: 'Il sito ha rifiutato la password', at: '2026-12-25T19:00:00Z', runId: null, by: null },
  { id: 'access-3', kind: 'consent', outcome: 'ok', reasonCode: null, text: 'Autorizzazione data', at: '2026-12-20T09:00:00Z', runId: null, by: ME },
];

export const RECEIPT_NAME = 'ricevuta-TEST-2026-12.pdf';
const FILING = { ...CLEANING_FLOW, id: 'flow-istat', name: 'Invii ISTAT del mese' };

export function runAsking(connectionId: string, kind: AgentPortalQuestionKind = 'portalAccess', code = 'portal.access_needed'): AgentRunSummary {
  return {
    id: 'run-istat', flowId: FILING.id, flowName: FILING.name, subject: null, status: 'waitingPerson', startedAt: '2026-12-26T07:00:00Z', endedAt: null, deadline: null, tokens: 0, assignee: null,
    question: {
      id: 'wait-istat', code, title: 'Manca solo il tuo accesso', detail: 'Ho preparato gli invii di dicembre per le tue 3 case in Veneto. Entra con SPID: al resto penso io.', deadline: null,
      options: [{ key: 'enter', label: 'Entra', primary: true }, { key: 'later', label: 'Ricordamelo domani' }], input: { kind, value: { connectionId } },
    },
  };
}

export function filingRun(connectionId: string, more: Partial<AgentRunDetail> = {}): AgentRunDetail {
  return {
    ...runAsking(connectionId), status: 'done', question: null, endedAt: '2026-12-26T09:40:00Z', goal: 'Invii ISTAT del mese fatti', version: 1, checks: [],
    steps: [{
      number: 1, kind: 'browser', title: 'Invii di dicembre fatti', detail: 'Il sito li ha accettati tutti.', actor: null, at: '2026-12-26T09:39:00Z', outcome: 'ok',
      proof: [{ kind: 'portalReceipt', url: `${connectionId.replaceAll('-', '')}/${RECEIPT_NAME}` }],
    }],
    ...more,
  };
}

const HOME = HOMES_VENETO[0];
/** What the tools of the specialists leave as proof: the pages they worked on. */
export const RESULT_URLS = {
  bookings: '/app/short-rent/bookings?chip=upcoming',
  statement: '/app/account/owner-close/statement?owner=owner-test&period=2026-11',
  payouts: '/app/account/owner-close/payouts?period=2026-11&owner=owner-test',
  compliance: '/app/short-rent/compliance',
  home: `/app/short-rent/properties/${HOME.id}`,
  report: '/api/agents/reports/owner-payments?from=2026-11&to=2026-12&parts=payments&format=xlsx',
  istatMonth: '/api/agents/reports/istat-month?from=2026-11&to=2026-11&format=csv',
} as const;

export function specialistRun(...results: (keyof typeof RESULT_URLS)[]): AgentRunDetail {
  return {
    ...filingRun(VENETO_CONNECTED.id), id: 'run-results', flowName: 'Lavori della sera', goal: 'Lavori della sera fatti',
    steps: results.map((result, index) => ({
      number: index + 1, kind: 'agent', title: `Lavoro ${index + 1} fatto`, detail: null, actor: null, at: '2026-12-26T09:39:00Z', outcome: 'ok', proof: [{ kind: 'link', url: RESULT_URLS[result] }],
    })),
  };
}

const values = (priceCents: number) => ({ priceCents, minNights: 2, closedToArrival: false, closedToDeparture: false });
export const PRICE_CHANGE: CalendarChangeRequest = {
  propertyIds: [HOME.id], from: '2027-01-02', to: '2027-01-04', price: { action: 'Set', value: 130 }, minNights: { action: 'Keep' }, maxNights: { action: 'Keep' },
  closedToArrival: { action: 'Keep' }, closedToDeparture: { action: 'Keep' }, closedToSale: { action: 'Keep' }, minAdvanceDays: { action: 'Keep' }, maxAdvanceDays: { action: 'Keep' },
};
export const PRICE_PREVIEW: CalendarChangePreview = {
  properties: [{
    propertyId: HOME.id, name: HOME.name, mirrored: true, days: 3, changedDays: 2, unchangedDays: 0, takenDays: 1, skippedPastDays: 0, estimatedQuotaUnits: 2,
    samples: [{ date: '2027-01-02', before: values(12000), after: values(13000) }, { date: '2027-01-03', before: values(11000), after: values(13000) }],
  }],
  days: 3, changedDays: 2, unchangedDays: 0, takenDays: 1, skippedPastDays: 0, estimatedQuotaUnits: 2,
  warnings: [{ code: 'channel.minimum', propertyId: HOME.id, message: 'Un canale non accetta prezzi sotto 100 € (TEST).' }],
};

export const COMPUTED_PRICES: AgentPriceProposal = {
  houses: [{
    propertyId: HOME.id, name: HOME.name, currency: 'EUR',
    channels: [{ name: 'Sito di prova (TEST)', receivesPrice: true, way: 'direct' }, { name: 'Calendario di prova (TEST)', receivesPrice: false, way: 'calendarOnly' }],
    changes: [
      { from: '2026-12-30', to: '2027-01-01', nights: 3, before: 100, after: 140, why: 'holiday' },
      { from: '2027-01-09', to: '2027-01-09', nights: 1, before: 100, after: 90, why: 'lowSeason' },
    ],
  }],
};

export function runProposingPrices(input: AgentQuestionInput = { kind: 'calendarChange', value: PRICE_CHANGE }): AgentRunSummary {
  const run = runAsking(VENETO_CONNECTED.id);
  return {
    ...run, id: 'run-prices', flowId: 'flow-prices', flowName: 'Prezzi del fine settimana',
    question: {
      id: 'wait-prices', code: 'pricing.apply', title: 'Cambio i prezzi?', detail: null, deadline: null,
      options: [{ key: 'approve', label: 'Accetta', primary: true }, { key: 'reject', label: 'Rifiuta' }], input,
    },
  };
}
