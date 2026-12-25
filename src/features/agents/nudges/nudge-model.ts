import type { AgentImprovement, AgentNotice, AgentSuggestion } from '@/types/agents.types';
import type { AgentText } from '../agents-model';

export type Nudge =
  | { kind: 'notice'; notice: AgentNotice }
  | { kind: 'handedOver'; notices: AgentNotice[] }
  | { kind: 'suggestion'; suggestion: AgentSuggestion };

/** What waits for the person in Notifiche: a better version is there too, though nothing pops up for it. */
export type AgentNews = Nudge | { kind: 'improvement'; improvement: AgentImprovement };

export type NoticeKind = 'handedOver' | 'updated' | 'wentBack' | Exclude<AgentNotice['status'], 'applied'>;

/** What was applied is told by the versions: the same one is a flow that passed to another person, an older one is CasaZen taking back its own change. */
export function noticeKind({ status, fromVersion, toVersion }: AgentNotice): NoticeKind {
  if (status !== 'applied') return status;
  return fromVersion === toVersion ? 'handedOver' : fromVersion > toVersion ? 'wentBack' : 'updated';
}

export const isHandedOver = (notice: AgentNotice): boolean => noticeKind(notice) === 'handedOver';

export const isProposed = (suggestion: AgentSuggestion): boolean => suggestion.status === 'proposed';

/** One at a time, and what already changed comes before what could be handed over. */
export function nextNudge(notices: readonly AgentNotice[], announced: AgentSuggestion | null): Nudge | null {
  const handed = notices.filter(isHandedOver);
  if (handed.length > 0) return { kind: 'handedOver', notices: handed };
  if (notices.length > 0) return { kind: 'notice', notice: notices[0] };
  return announced && isProposed(announced) ? { kind: 'suggestion', suggestion: announced } : null;
}

export function nudgeId(news: AgentNews): string {
  switch (news.kind) {
    case 'suggestion': return news.suggestion.id;
    case 'improvement': return news.improvement.id;
    case 'notice': return news.notice.id;
    case 'handedOver': return news.notices.map(({ id }) => id).join(':');
  }
}

const PREFIX = 'casazen:agents:nudged';
const dayOf = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

/** One suggestion a day for each person and organization, on this browser. */
export function suggestedToday(orgId: string, userId: string, now: Date = new Date()): boolean {
  try {
    return window.localStorage.getItem(`${PREFIX}:${orgId}:${userId}`) === dayOf(now);
  } catch {
    // Without storage there is no way to count: better one notification less than one at every step.
    return true;
  }
}

export function markSuggested(orgId: string, userId: string, now: Date = new Date()): void {
  try {
    window.localStorage.setItem(`${PREFIX}:${orgId}:${userId}`, dayOf(now));
  } catch {
    // `suggestedToday` already answers yes.
  }
}

export interface NoticeText {
  title: AgentText | string;
  detail: AgentText | string;
}

const NOTICE_TITLES: Record<Exclude<NoticeKind, 'handedOver'>, string> = {
  updated: 'agents.notice.updated',
  wentBack: 'agents.notice.wentBack',
  waitingCredit: 'agents.notice.toUpdate',
  available: 'agents.notice.available',
  kept: 'agents.notice.kept',
  stopped: 'agents.notice.stopped',
};

/** The person the flows come from, when they all come from the same one. */
function previousOwnerOf(notices: readonly AgentNotice[]): string | null {
  const owner = notices[0]?.previousOwner;
  return owner && notices.every(({ previousOwner }) => previousOwner?.id === owner.id) ? owner.name : null;
}

export function noticeText(notices: readonly AgentNotice[]): NoticeText {
  const [first] = notices;
  if (!first) return { title: '', detail: '' };
  const kind = noticeKind(first);
  const from = previousOwnerOf(notices);
  const values = { name: first.flowName, count: notices.length, from: from ?? '', number: first.toVersion };
  if (kind === 'handedOver') return { title: { key: from ? 'agents.notice.yoursFrom' : 'agents.notice.yours', values }, detail: { key: 'agents.notice.workAsBefore' } };
  const title = { key: NOTICE_TITLES[kind], values };
  if (kind === 'waitingCredit') return { title, detail: { key: 'agents.notice.noCredit' } };
  return { title, detail: (kind === 'updated' ? first.items[0]?.title : undefined) ?? first.text };
}
