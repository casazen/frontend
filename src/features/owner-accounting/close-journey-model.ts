import type { OwnerBulkAction, OwnerCloseReadiness, OwnerPeriodReadiness, TaxF24Record, TaxFilingState, TaxReconciliation, TaxReportingDataset } from '@/types';
import { escapeIcsText, foldIcsLine } from '@/features/public-booking/confirmation/build-ics';
import { addDays, nightsBetween } from '@/lib/stay-dates';
import { groupAnomalies, groupOf, toCents, type CloseSummary, type OwnerGroup, type Period } from './owner-accounting-model';

export const JOURNEY_STEPS = ['check', 'statements', 'settle', 'tax'] as const;

export type JourneyStepId = (typeof JOURNEY_STEPS)[number];

export type JourneyStepState = 'done' | 'current' | 'upcoming';

export interface JourneyStep {
  id: JourneyStepId;
  state: JourneyStepState;
  left: number;
  total: number;
  /** A blocking anomaly or an overdue deadline: the step is told with the warning tone. */
  attention: boolean;
}

export interface StatementCounts {
  toPrepare: number;
  toVerify: number;
  approved: number;
  published: number;
  closed: number;
}

export interface TaxFacts {
  obligations: number;
  f24: Pick<TaxF24Record, 'paidAt' | 'filingState'> | null;
  monthFilingState: TaxFilingState | null;
}

export interface CloseJourney {
  steps: JourneyStep[];
  suggested: JourneyStepId;
  percent: number;
  monthDone: boolean;
  allDone: boolean;
  empty: boolean;
  counts: StatementCounts;
}

const FILED: ReadonlySet<TaxFilingState> = new Set(['Submitted', 'Accepted']);

export const isFiled = (state: TaxFilingState | null | undefined): boolean => state != null && FILED.has(state);

export function statementCounts(readiness: OwnerCloseReadiness): StatementCounts {
  const counts: StatementCounts = { toPrepare: 0, toVerify: 0, approved: 0, published: 0, closed: 0 };
  for (const owner of readiness.owners) {
    if (owner.status === 'Closed') {
      counts.closed += 1;
      continue;
    }
    counts[groupOf(owner.latestStatus)] += 1;
  }
  return counts;
}

export function taxFactsOf(reconciliation: TaxReconciliation | undefined, month: number, f24: TaxF24Record | null | undefined): TaxFacts | null {
  if (!reconciliation) return null;
  const row = reconciliation.months.find((candidate) => candidate.month === month);
  return { obligations: row?.obligations ?? 0, f24: f24 ?? null, monthFilingState: row?.filingState ?? null };
}

export type F24Stage = 'none' | 'toGenerate' | 'toPay' | 'paid';

export function f24StageOf(facts: TaxFacts): F24Stage {
  if (facts.f24?.paidAt || isFiled(facts.f24?.filingState) || isFiled(facts.monthFilingState)) return 'paid';
  if (facts.f24 || facts.monthFilingState) return 'toPay';
  return toCents(facts.obligations) > 0 ? 'toGenerate' : 'none';
}

/**
 * The road of the month. The statements and the close are one owner at a time, so their steps count what is left; the tax step is done when
 * there is no withholding to pay or its F24 is paid. A month without owners has nothing to close, and only its tax step can still ask something.
 */
export function journeyOf(readiness: OwnerCloseReadiness, summary: CloseSummary, tax: TaxFacts | null): CloseJourney {
  const counts = statementCounts(readiness);
  const owners = summary.owners;
  const anomalies = groupAnomalies(readiness);
  const blocking = anomalies.filter((group) => group.blocking).length;
  const statementsLeft = counts.toPrepare + counts.toVerify + counts.approved;
  const openOwners = owners - summary.closed;
  const f24 = tax ? f24StageOf(tax) : 'none';
  const taxLeft = f24 === 'toGenerate' || f24 === 'toPay' ? 1 : 0;

  const raw: Omit<JourneyStep, 'state'>[] = [
    { id: 'check', left: blocking, total: anomalies.length, attention: blocking > 0 },
    { id: 'statements', left: statementsLeft, total: owners, attention: false },
    { id: 'settle', left: openOwners, total: owners, attention: false },
    { id: 'tax', left: taxLeft, total: tax && f24 !== 'none' ? 1 : 0, attention: false },
  ];
  const firstOpen = raw.find((step) => step.left > 0)?.id ?? null;
  const steps = raw.map((step): JourneyStep => ({ ...step, state: step.left === 0 ? 'done' : step.id === firstOpen ? 'current' : 'upcoming' }));

  const fractions = [
    blocking === 0 ? 1 : owners === 0 ? 0 : summary.ready / owners,
    owners === 0 ? 1 : (owners - statementsLeft) / owners,
    owners === 0 ? 1 : summary.closed / owners,
    taxLeft === 0 ? 1 : 0,
  ];
  const percent = Math.round((fractions.reduce((sum, value) => sum + value, 0) / fractions.length) * 100);
  const monthDone = steps.slice(0, 3).every((step) => step.state === 'done');

  return {
    steps,
    suggested: firstOpen ?? 'tax',
    percent,
    monthDone,
    allDone: firstOpen === null,
    empty: owners === 0 && readiness.issues.length === 0,
    counts,
  };
}

export const isJourneyStep = (value: string | null | undefined): value is JourneyStepId => (JOURNEY_STEPS as readonly string[]).includes(value ?? '');

// The F24 of the withholding of a month is due on the 16th of the next one (ADR-018-R8, the server's `F24Dates.DueDateOf`).
export function f24DueDate({ year, month }: Period): string {
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  return `${next.year}-${String(next.month).padStart(2, '0')}-16`;
}

// The Certificazione Unica of the withholding on short lets is sent by 16 March of the year after the payments.
export function cuDueDate(year: number): string {
  return `${year + 1}-03-16`;
}

export function daysUntil(today: string, day: string): number {
  if (day === today) return 0;
  return day > today ? nightsBetween(today, day) : -nightsBetween(day, today);
}

export type DeadlineKind = 'f24' | 'cu';

export type DeadlineTone = 'neutral' | 'warning' | 'danger' | 'success';

export interface Deadline {
  kind: DeadlineKind;
  due: string;
  daysLeft: number;
  done: boolean;
  tone: DeadlineTone;
  year: number;
  month: number | null;
}

export const DEADLINE_WARNING_DAYS = 10;
export const DEADLINE_DANGER_DAYS = 3;

export function deadlineTone(daysLeft: number, done: boolean): DeadlineTone {
  if (done) return 'success';
  if (daysLeft <= DEADLINE_DANGER_DAYS) return 'danger';
  return daysLeft <= DEADLINE_WARNING_DAYS ? 'warning' : 'neutral';
}

export function deadlinesOf(input: {
  period: Period;
  today: string;
  tax: TaxFacts | null;
  reconciliation: Pick<TaxReconciliation, 'obligationsTotal'> | undefined;
  annual: Pick<TaxReportingDataset, 'filingState'> | null | undefined;
}): Deadline[] {
  const { period, today, tax, reconciliation, annual } = input;
  const deadlines: Deadline[] = [];
  if (tax) {
    const stage = f24StageOf(tax);
    if (stage !== 'none') {
      const due = f24DueDate(period);
      const daysLeft = daysUntil(today, due);
      const done = stage === 'paid';
      deadlines.push({ kind: 'f24', due, daysLeft, done, tone: deadlineTone(daysLeft, done), year: period.year, month: period.month });
    }
  }
  if (reconciliation && toCents(reconciliation.obligationsTotal) > 0) {
    const due = cuDueDate(period.year);
    const daysLeft = daysUntil(today, due);
    const done = isFiled(annual?.filingState);
    deadlines.push({ kind: 'cu', due, daysLeft, done, tone: deadlineTone(daysLeft, done), year: period.year, month: null });
  }
  return deadlines.sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
}

/** The deadlines that ask for a word at the top of the page: not done, and close or past. */
export const urgentDeadlines = (deadlines: readonly Deadline[]): Deadline[] => deadlines.filter((deadline) => !deadline.done && deadline.tone !== 'neutral');

export interface DeadlineEvent {
  uid: string;
  day: string;
  title: string;
  description: string;
  url: string;
}

const compact = (day: string) => day.replace(/-/g, '');

/**
 * A deadline as an all-day event with two alarms, three days and one day before, so the phone of the person reminds them even when CasaZen is closed.
 * The UID is stable for the same deadline: importing it again updates the event instead of doubling it.
 */
export function deadlineIcs(event: DeadlineEvent, stamp: Date): string {
  const alarm = (trigger: string) => ['BEGIN:VALARM', `TRIGGER:${trigger}`, 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcsText(event.title)}`, 'END:VALARM'];
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CasaZen//Chiusura mensile//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}@casazen.it`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}`,
    `DTSTART;VALUE=DATE:${compact(event.day)}`,
    `DTEND;VALUE=DATE:${compact(addDays(event.day, 1))}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `URL:${event.url}`,
    ...alarm('-P3D'),
    ...alarm('-P1D'),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export const deadlineUid = (deadline: Pick<Deadline, 'kind' | 'year' | 'month'>): string =>
  deadline.kind === 'f24' ? `owner-close-f24-${deadline.year}-${String(deadline.month).padStart(2, '0')}` : `owner-close-cu-${deadline.year}`;

export type ChoiceMode = 'one' | 'all';

// From this many owners in a step, doing them one at a time is the slow road: the step for everyone, with the list of who did not go on, is suggested.
export const ALL_TOGETHER_FROM = 6;

export const suggestedMode = (owners: number): ChoiceMode => (owners >= ALL_TOGETHER_FROM ? 'all' : 'one');

export const OPEN_STATEMENT_GROUPS: readonly OwnerGroup[] = ['toPrepare', 'toVerify', 'approved'];

export type OwnerListGroup = OwnerGroup | 'closed';

/** The step of an owner on the road: closed owners are done whatever their last version says, the published ones wait for the payment and the close. */
export function stepOfOwner(owner: Pick<OwnerPeriodReadiness, 'status' | 'latestStatus'>): 'statements' | 'settle' {
  if (owner.status === 'Closed') return 'settle';
  return groupOf(owner.latestStatus) === 'published' ? 'settle' : 'statements';
}

export const ownersIn = (readiness: OwnerCloseReadiness, group: OwnerListGroup): OwnerPeriodReadiness[] =>
  readiness.owners.filter((owner) => (group === 'closed' ? owner.status === 'Closed' : owner.status !== 'Closed' && groupOf(owner.latestStatus) === group));

export function statementsBulkAction(counts: StatementCounts): OwnerBulkAction {
  if (counts.toPrepare > 0) return 'Generate';
  if (counts.toVerify > 0) return 'Approve';
  return 'Publish';
}
