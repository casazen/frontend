import type { StatusTone } from '@/lib/status-dictionary';
import type { ObligationState, ObligationStatus, PropertyObligations } from '@/types/obligations.types';

export const OBLIGATION_VIEWS = ['all', 'problems', 'italy', 'ticino', 'switzerland'] as const;
export type ObligationView = (typeof OBLIGATION_VIEWS)[number];

export const OBLIGATION_TONES: Record<ObligationState, StatusTone> = {
  NotRequired: 'neutral',
  NothingDue: 'neutral',
  Compliant: 'success',
  InProgress: 'info',
  ToDo: 'warning',
  Problem: 'danger',
  NotActive: 'neutral',
};

const NAMED_PROBLEMS: ReadonlySet<string> = new Set(['credentials_refused', 'deadline_overdue']);

export type ObligationKind = 'police' | 'istat' | 'touristTax';

export function obligationText(kind: ObligationKind, status: ObligationStatus): { key: string; count: number } {
  const count = status.count;
  if (status.state === 'ToDo') return { key: `todo.${kind}`, count };
  if (status.state === 'Problem') return { key: `problem.${status.reason && NAMED_PROBLEMS.has(status.reason) ? status.reason : 'other'}`, count };
  return { key: `state.${status.state}`, count };
}

export const hasProblem = (row: PropertyObligations) =>
  [row.police, row.istat, row.touristTax].some((status) => status.state === 'Problem') || row.cinStatus === 'Missing' || row.cinStatus === 'Invalid';

const VIEW_OF: Record<ObligationView, (row: PropertyObligations) => boolean> = {
  all: () => true,
  problems: hasProblem,
  italy: (row) => row.area === 'Italy',
  ticino: (row) => row.area === 'Ticino',
  switzerland: (row) => row.area === 'Switzerland',
};

export const inView = (row: PropertyObligations, view: ObligationView) => VIEW_OF[view](row);

/** The areas are offered only when they tell the properties apart. */
export function viewsFor(rows: readonly PropertyObligations[]): ObligationView[] {
  const areas = new Set(rows.map((row) => row.area));
  return OBLIGATION_VIEWS.filter((view) => view === 'all' || view === 'problems' || (areas.size > 1 && rows.some((row) => inView(row, view))));
}

export const refusedIstat = (rows: readonly PropertyObligations[]) =>
  rows.filter((row) => row.istat.state === 'Problem' && row.istat.reason === 'credentials_refused');
