import type { AlloggiatiSummaryDto, AlloggiatiWebStatus } from '@/types/alloggiati.types';
import { isoDatePart } from './alloggiati-status.utils';

export const ALLOGGIATI_VIEWS = ['toSend', 'rejected', 'sent', 'all'] as const;
export type AlloggiatiView = (typeof ALLOGGIATI_VIEWS)[number];

type AlloggiatiGroup = Exclude<AlloggiatiView, 'all'> | 'other';

/** `other` is what waits for nobody here: in transmission, entrusted to the channel manager (never told as sent) or not owed. */
const GROUP_OF: Record<AlloggiatiWebStatus, AlloggiatiGroup> = {
  DaInviare: 'toSend',
  DaInviareManualmente: 'toSend',
  Errore: 'rejected',
  Rifiutato: 'rejected',
  ChannelManagerWriteFailed: 'rejected',
  PartiallyAccepted: 'rejected',
  ToVerify: 'rejected',
  Inviato: 'sent',
  InviatoManualmente: 'sent',
  SentReceiptPending: 'sent',
  Sending: 'other',
  EntrustedToChannelManager: 'other',
  NotDue: 'other',
};

const GROUP_ORDER: Record<AlloggiatiGroup, number> = { rejected: 0, toSend: 1, other: 2, sent: 3 };

export const groupOf = (row: Pick<AlloggiatiSummaryDto, 'status'>): AlloggiatiGroup => GROUP_OF[row.status] ?? 'other';

export function readView(value: string | null): AlloggiatiView {
  return ALLOGGIATI_VIEWS.find((view) => view === value) ?? 'all';
}

export interface AlloggiatiFilters {
  view: AlloggiatiView;
  property: string;
  from: string;
  to: string;
}

export function matchesFilters(row: AlloggiatiSummaryDto, { property, from, to }: Omit<AlloggiatiFilters, 'view'>): boolean {
  const day = isoDatePart(row.checkInDate);
  return (!property || row.propertyName === property) && (!from || day >= from) && (!to || day <= to);
}

export function countViews(rows: readonly AlloggiatiSummaryDto[]): Record<AlloggiatiView, number> {
  const counts = { toSend: 0, rejected: 0, sent: 0, all: rows.length };
  for (const row of rows) {
    const group = groupOf(row);
    if (group !== 'other') counts[group] += 1;
  }
  return counts;
}

function deadlineTime(row: AlloggiatiSummaryDto): number {
  const time = new Date(row.deadlineAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

export interface AlloggiatiSections {
  days: { day: string; rows: AlloggiatiSummaryDto[] }[];
  others: AlloggiatiSummaryDto[];
}

export function sectionsOf(rows: readonly AlloggiatiSummaryDto[]): AlloggiatiSections {
  const byDay = new Map<string, AlloggiatiSummaryDto[]>();
  const others: AlloggiatiSummaryDto[] = [];
  for (const row of rows) {
    if (groupOf(row) !== 'toSend') {
      others.push(row);
      continue;
    }
    const day = isoDatePart(row.checkInDate);
    byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  return {
    days: [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, list]) => ({ day, rows: list.sort((a, b) => deadlineTime(a) - deadlineTime(b)) })),
    others: others.sort((a, b) => GROUP_ORDER[groupOf(a)] - GROUP_ORDER[groupOf(b)] || b.checkInDate.localeCompare(a.checkInDate)),
  };
}
