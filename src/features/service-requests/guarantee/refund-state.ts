import type { StatusTone } from '@/lib/status-dictionary';

const REFUND_STATES: Readonly<Record<string, { state: string; tone: StatusTone }>> = {
  Succeeded: { state: 'done', tone: 'success' },
  Failed: { state: 'failed', tone: 'danger' },
  Canceled: { state: 'canceled', tone: 'neutral' },
  RequiresAction: { state: 'action', tone: 'warning' },
};
export const refundState = (status: string) => REFUND_STATES[status] ?? { state: 'pending', tone: 'warning' as const };
