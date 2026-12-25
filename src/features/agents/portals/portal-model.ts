import { formatStayDate, isStayDate, startOfMonth, addDays } from '@/lib/stay-dates';
import type { AgentPortal, AgentPortalQuestionKind, AgentPortalSite, AgentPortalSites, AgentQuestion, AgentQuestionInput, AgentRunSummary } from '@/types/agents.types';
import { isAsking, type AskingRun } from '../agents-model';

/** The homes carry the codes of CasaZen for their region, the sites those of ISTAT. */
const ISTAT_REGION: Readonly<Record<string, string>> = {
  PIE: '01', VDA: '02', LOM: '03', TAA: '04', VEN: '05', FVG: '06', LIG: '07', EMR: '08', TOS: '09', UMB: '10',
  MAR: '11', LAZ: '12', ABR: '13', MOL: '14', CAM: '15', PUG: '16', BAS: '17', CAL: '18', SIC: '19', SAR: '20',
};

export interface PortalHome {
  id: string;
  name: string;
  regionCode?: string | null;
}

export function homesOfSite<THome extends PortalHome>(site: Pick<AgentPortalSite, 'regions'>, homes: readonly THome[]): THome[] {
  if (site.regions.length === 0) return [...homes];
  return homes.filter(({ regionCode }) => regionCode && site.regions.includes(ISTAT_REGION[regionCode]));
}

export interface SiteChoice {
  site: AgentPortalSite;
  homes: PortalHome[];
  /** The office was already asked for the access: the same connection goes on. */
  portal: AgentPortal | null;
}

/** The sites that would help with the homes there are, without those already connected: the person never looks for them. */
export function sitesToConnect(sites: readonly AgentPortalSite[], homes: readonly PortalHome[], portals: readonly AgentPortal[]): SiteChoice[] {
  return sites.flatMap((site) => {
    const own = homesOfSite(site, homes);
    const known = portals.filter((portal) => portal.portalKey === site.key && portal.status !== 'revoked');
    const waiting = known.find(waitsForOffice) ?? null;
    return site.usable && own.length > 0 && (known.length === 0 || waiting) ? [{ site, homes: own, portal: waiting }] : [];
  });
}

export const waitsForOffice = (portal: Pick<AgentPortal, 'status' | 'lastErrorCode'>): boolean => portal.status === 'draft' && portal.lastErrorCode === 'portal.credentials_requested';

export type CredentialKind = 'password' | 'otpEmail' | 'otpSms' | 'otpApp';
const CREDENTIAL_KINDS: readonly CredentialKind[] = ['password', 'otpEmail', 'otpSms', 'otpApp'];

/** What is asked is the least the site accepts; `null` when only the person can go in. */
export function credentialKindOf(site: Pick<AgentPortalSite, 'access'>): CredentialKind | null {
  return CREDENTIAL_KINDS.find((kind) => site.access.includes(kind)) ?? null;
}

export const takesCodes = (portal: Pick<AgentPortal, 'accessKind'>): boolean => ['otpApp', 'otpEmail', 'otpSms', 'spidAutomatic'].includes(portal.accessKind);

export type PortalStage = 'checking' | 'code' | 'password' | 'spid' | 'credentials' | 'access' | 'problem' | 'connected' | 'closed';

const ONLY_THE_PERSON = new Set(['portal.access_needed', 'portal.captcha']);
const CODE_REASONS = new Set(['portal.code_needed', 'portal.code_awaited', 'portal.code_expired']);

/** What a connection needs now, from the site and from the job that waits for it. */
export function stageOf(portal: AgentPortal, question: AgentPortalQuestionKind | null = null): PortalStage {
  const reason = portal.lastErrorCode ?? '';
  const codeStage = takesCodes(portal) ? 'code' : 'access';
  switch (portal.status) {
    case 'revoked':
      return 'closed';
    case 'testing':
      return CODE_REASONS.has(reason) ? codeStage : 'checking';
    case 'blocked':
      return portal.accessKind === 'assisted' ? 'access' : portal.accessKind === 'spidAutomatic' ? 'spid' : 'password';
    case 'draft':
      if (ONLY_THE_PERSON.has(reason)) return 'access';
      if (CODE_REASONS.has(reason)) return codeStage;
      if (portal.accessKind === 'assisted') return reason ? 'problem' : 'access';
      return portal.hasCredentials ? 'problem' : 'credentials';
    default:
      if (question === 'portalAccess') return 'access';
      if (question === 'portalCode') return codeStage;
      if (question === 'portalPassword') return portal.accessKind === 'spidAutomatic' ? 'spid' : portal.accessKind === 'assisted' ? 'access' : 'password';
      return 'connected';
  }
}

const PORTAL_QUESTIONS: ReadonlySet<string> = new Set<AgentPortalQuestionKind>(['portalAccess', 'portalCode', 'portalPassword']);

type PortalQuestionInput = Extract<AgentQuestionInput, { kind: AgentPortalQuestionKind }>;

export function portalInputOf(question: Pick<AgentQuestion, 'input'>): PortalQuestionInput | null {
  const { input } = question;
  return input && PORTAL_QUESTIONS.has(input.kind) ? (input as PortalQuestionInput) : null;
}

export function runAskingFor(runs: readonly AgentRunSummary[], connectionId: string): AskingRun | null {
  return runs.filter(isAsking).find((run) => portalInputOf(run.question)?.value.connectionId === connectionId) ?? null;
}

/** «Pensaci tu» for SPID: the site, the provider and the function must all allow it. */
export function canEntrustSpid(sites: AgentPortalSites | undefined, portalKey: string, spidOn: boolean): boolean {
  const site = sites?.sites.find(({ key }) => key === portalKey);
  return Boolean(spidOn && sites?.spidReady && site?.access.includes('spidAutomatic') && sites.spidProviders.some(({ automatic }) => automatic));
}

export function homesCount(portal: Pick<AgentPortal, 'propertyIds'>, homes: readonly PortalHome[], site: Pick<AgentPortalSite, 'regions'> | undefined): number {
  return portal.propertyIds?.length ?? (site ? homesOfSite(site, homes).length : homes.length);
}

/** The homes of the site that arrived after it was connected. */
export function homesToAdd(portal: Pick<AgentPortal, 'propertyIds'>, homes: readonly PortalHome[], site: Pick<AgentPortalSite, 'regions'> | undefined): PortalHome[] {
  if (portal.propertyIds === null || !site) return [];
  return homesOfSite(site, homes).filter(({ id }) => !portal.propertyIds!.includes(id));
}

export function dueDay(instant: string | null, locale: string): string | null {
  const day = instant?.slice(0, 10) ?? '';
  return isStayDate(day) ? formatStayDate(day, locale, { day: 'numeric', month: 'long' }) : null;
}

export function monthOf(day: string, locale: string): string {
  return formatStayDate(day, locale, { month: 'long' });
}

/** The month of a filing: the one before the month it is due in. */
export function filedMonth(due: string): string {
  return startOfMonth(addDays(startOfMonth(due.slice(0, 10)), -1));
}

/** The month of a period («2026-11»); a year stays as it is. */
export function periodName(period: string, locale: string): string {
  return /^\d{4}-\d{2}$/.test(period) ? monthOf(`${period}-01`, locale) : period;
}

export function sentence(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

export function secondsLeft(until: string | null, now: number): number {
  return until ? Math.max(0, Math.ceil((Date.parse(until) - now) / 1000)) : 0;
}

export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
