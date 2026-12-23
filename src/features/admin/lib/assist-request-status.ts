import { Ban, CheckCircle2, CircleHelp, Hourglass, Wrench, type LucideIcon } from 'lucide-react';
import type { StatusTone } from '@/lib/status-dictionary';
import type { AssistUpdateStatus } from '@/types/onboarding.types';

const STATUS_VIEW: Record<string, { tone: StatusTone; Icon: LucideIcon; key: string }> = {
  Requested: { tone: 'warning', Icon: Hourglass, key: 'requested' },
  InProgress: { tone: 'info', Icon: Wrench, key: 'inProgress' },
  Done: { tone: 'success', Icon: CheckCircle2, key: 'done' },
  Cancelled: { tone: 'neutral', Icon: Ban, key: 'cancelled' },
};
const UNKNOWN_STATUS = { tone: 'warning', Icon: CircleHelp, key: 'unknown' } as const;

export function assistStatusView(status: string) {
  return STATUS_VIEW[status] ?? UNKNOWN_STATUS;
}

export interface AssistAction {
  status: AssistUpdateStatus;
  key: 'take' | 'done' | 'cancel';
  from: readonly string[];
}

/** What staff can do with a request, from the least to the most prominent. A closed request, or a status this version does not know, has none (the server answers 409). */
const ACTIONS: readonly AssistAction[] = [
  { status: 'cancelled', key: 'cancel', from: ['Requested', 'InProgress'] },
  { status: 'done', key: 'done', from: ['Requested', 'InProgress'] },
  { status: 'inProgress', key: 'take', from: ['Requested'] },
];

export function assistActions(status: string): AssistAction[] {
  return ACTIONS.filter((action) => action.from.includes(status));
}
