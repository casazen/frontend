import type { Page } from '@playwright/test';
import {
  codeAsked, EMILIA_CONNECTED, EMILIA_TESTING, filingRun, HOMES_EMILIA, HOMES_VENETO, PORTAL_ACCESSES, PORTAL_SITES, PRICE_PREVIEW, VENETO_CONNECTED, VENETO_FILED, VENETO_SITE, VENETO_SPID,
} from '../../src/test/agents-portals-fixtures';
import { AGENTS_NOW, OVERVIEW } from '../../src/test/agents-fixtures';
import type { AgentPortal, AgentPortalPage, AgentPortalSites, AgentRunDetail, AgentRunSummary } from '../../src/types/agents.types';
import { mockAgents, type AgentsState } from './agents-mock';

export interface PortalsState extends AgentsState {
  portals: AgentPortal[];
  sites: AgentPortalSites;
  run: AgentRunDetail;
  /** What each connection becomes the next time it is read: the server works on its own. */
  then: Record<string, AgentPortal>;
  page: AgentPortalPage['state'] | null;
}

/** The minutes are counted from the hour of the boards, which is the hour of the page. */
export const inMinutes = (minutes: number) => new Date(Date.parse(AGENTS_NOW) + minutes * 60_000).toISOString();

const PAGE = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900" font-family="sans-serif"><rect width="700" height="900" fill="#fff"/><rect width="700" height="90" fill="#17324d"/>
<text x="40" y="56" font-size="28" fill="#fff">Accesso con SPID (TEST)</text><text x="40" y="180" font-size="24">Nome utente</text><rect x="40" y="200" width="620" height="64" fill="none" stroke="#5c6f82" stroke-width="2"/>
<text x="40" y="330" font-size="24">Password</text><rect x="40" y="350" width="620" height="64" fill="none" stroke="#5c6f82" stroke-width="2"/><rect x="40" y="470" width="620" height="72" fill="#0066cc"/>
<text x="290" y="516" font-size="26" fill="#fff">Entra</text><text x="40" y="840" font-size="20" fill="#5c6f82">DOCUMENTO DI TEST</text></svg>`;

export async function mockAgentPortals(page: Page, { flags = {}, questions = [], ...changes }: Partial<PortalsState> & { flags?: Record<string, boolean>; questions?: AgentRunSummary[] } = {}): Promise<PortalsState> {
  const state: PortalsState = Object.assign(await mockAgents(page, {
    flags: { agentBuilder: true, agentBrowser: true, agentSpidAccess: true, ...flags }, runs: questions, overview: { ...OVERVIEW, questions }, ...changes,
  }), { portals: changes.portals ?? [], sites: changes.sites ?? PORTAL_SITES, run: changes.run ?? filingRun(VENETO_CONNECTED.id), then: changes.then ?? {}, page: null });

  await page.route(/\/api\/properties(\?|$)/, (route) => route.fulfill({ json: [...HOMES_EMILIA, ...HOMES_VENETO].filter(({ regionCode }) => state.sites.sites[0] === VENETO_SITE ? regionCode === 'VEN' : regionCode === 'EMR').map((home) => ({
    ...home, address: 'Via di prova 1', city: 'Città di prova', isActive: true, photoUrls: [], maxGuests: 4, bedrooms: 2, bathrooms: 1, basePrice: 100, rentalMode: 'ShortTerm',
  })) }));
  await page.route(/\/api\/calendar\/changes\/preview$/, (route) => route.fulfill({ json: PRICE_PREVIEW }));
  await page.route(/\/api\/agents\/runs\/run-(istat|results)$/, (route) => route.fulfill({ json: state.run }));
  await page.route(/\/api\/agents\/portals(\/|\?|$)/, (route) => {
    const request = route.request();
    const method = request.method();
    const [id, action, last] = (new URL(request.url()).pathname.split('/api/agents/portals')[1] ?? '').split('/').filter(Boolean).map(decodeURIComponent);
    const body = method === 'GET' || method === 'DELETE' ? null : request.postDataJSON();
    if (method !== 'GET') state.calls.push({ method, path: ['portals', id, action, last].filter(Boolean).join('/'), body });
    const put = (portal: AgentPortal) => {
      state.portals = [...state.portals.filter((other) => other.id !== portal.id), portal];
      return route.fulfill({ json: portal });
    };

    if (!id) return method === 'POST' ? put(EMILIA_TESTING) : route.fulfill({ json: state.portals });
    if (id === 'sites') return route.fulfill({ json: state.sites });
    if (id === 'credential-request') {
      return route.fulfill({ json: {
        office: 'Ufficio regionale (TEST)', to: 'ufficio@example.com', from: 'casa@example.com', houses: 4, subject: 'Credenziali per i gestionali (TEST)',
        body: 'Buongiorno,\nchiedo le credenziali per inviare i dati delle mie 4 case con un gestionale.\nDOCUMENTO DI TEST', sent: Boolean(body.send),
      } });
    }
    const portal = state.portals.find((candidate) => candidate.id === id);
    if (!portal) return route.fulfill({ status: 404, json: { code: 'portal_not_found', message: '' } });
    switch (action) {
      case undefined: {
        if (method === 'DELETE') {
          state.portals = state.portals.filter((other) => other.id !== id);
          return route.fulfill({ status: 204 });
        }
        if (method === 'PATCH') return put({ ...portal, status: body.password ? 'testing' : portal.status, ...(body.allowedOperations ? { operations: portal.operations.map((one) => ({ ...one, allowed: body.allowedOperations.includes(one.key) })) } : {}) });
        const next = state.then[id];
        if (next) {
          delete state.then[id];
          return put(next);
        }
        return route.fulfill({ json: portal });
      }
      case 'accesses': return route.fulfill({ json: PORTAL_ACCESSES });
      case 'code': return body?.code ? put(EMILIA_CONNECTED.id === id ? EMILIA_CONNECTED : { ...codeAsked(null), status: 'connected', lastErrorCode: null, lastErrorText: null, report: EMILIA_CONNECTED.report }) : put(codeAsked(inMinutes(-1)));
      case 'revoke': return put({ ...portal, status: 'revoked', hasCredentials: false });
      case 'spid-consent': return put(method === 'DELETE' ? VENETO_CONNECTED : { ...VENETO_SPID, status: 'testing' });
      case 'assisted-session': {
        if (last === 'frame') return route.fulfill({ contentType: 'image/svg+xml', body: PAGE });
        if (last === 'input') {
          if (body.kind === 'key') {
            state.page = 'signedIn';
            state.overview = { ...state.overview, questions: [] };
            state.portals = [VENETO_FILED];
          }
          return route.fulfill({ status: 204 });
        }
        if (method === 'DELETE') return route.fulfill({ status: 204 });
        if (method === 'POST') state.page = 'open';
        return route.fulfill({ json: { state: state.page, expiresAt: inMinutes(10), host: 'accesso.example.com' } });
      }
      default: return put(portal);
    }
  });
  return state;
}
