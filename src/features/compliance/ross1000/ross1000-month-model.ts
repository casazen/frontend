import { isAxiosError } from 'axios';
import type { TFunction } from 'i18next';
import { istatAreaText } from '@/features/compliance/lib/istat-area';
import type { StatusTone } from '@/lib/status-dictionary';
import type { Ross1000Capacity, Ross1000DayState, Ross1000Month, Ross1000MonthDay } from '@/types/ross1000.types';

export const DAY_TONES: Record<Ross1000DayState, StatusTone> = {
  open: 'neutral',
  problem: 'danger',
  preview_only: 'warning',
  ready: 'warning',
  correction: 'warning',
  sending: 'neutral',
  unknown: 'danger',
  partial: 'danger',
  accepted: 'success',
  rejected: 'danger',
  credentials_rejected: 'danger',
};

/** What a person may send from the day itself. Together with others only the days never sent go out: a correction is looked at first. */
const SENDABLE: ReadonlySet<Ross1000DayState> = new Set(['open', 'problem', 'ready', 'correction', 'rejected', 'credentials_rejected', 'accepted']);
const LOCKED: ReadonlySet<Ross1000DayState> = new Set(['sending', 'unknown']);
const REFUSED: ReadonlySet<Ross1000DayState> = new Set(['rejected', 'partial', 'credentials_rejected']);

export const maySendDay = (month: Ross1000Month, day: Ross1000MonthDay) => month.canSend && SENDABLE.has(day.state);
export const mayEditDay = (day: Ross1000MonthDay) => !LOCKED.has(day.state);
export const wasRefused = (day: Ross1000MonthDay) => REFUSED.has(day.state);

export type ReadyDay = Ross1000MonthDay & { capacity: Ross1000Capacity; hash: string };

export function readyDaysOf(month: Ross1000Month): ReadyDay[] {
  if (!month.canSend) return [];
  return month.days
    .filter((day): day is ReadyDay => day.state === 'ready' && day.capacity !== null && Boolean(day.hash))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** The day still going never counts: it is sent once it is over. */
export function allClosedDaysSent(month: Ross1000Month): boolean {
  const closed = month.days.filter((day) => day.state !== 'open');
  return closed.length > 0 && closed.every((day) => day.state === 'accepted');
}

export class Ross1000NotAccepted extends Error {
  readonly state: string;

  constructor(state: string) {
    super(state);
    this.name = 'Ross1000NotAccepted';
    this.state = state;
  }
}

/** Going on would repeat the same refusal, or pile up on an outcome nobody knows. */
export function stopsTheRun(error: unknown): boolean {
  if (error instanceof Ross1000NotAccepted) return error.state !== 'rejected' && error.state !== 'partial';
  return !isAxiosError(error) || !error.response || error.response.status !== 409;
}

const CODE = /^[a-z_]+$/;

export function rossErrorText(error: unknown, t: TFunction): string {
  if (error instanceof Ross1000NotAccepted) return t(`istatPage.ross.state.${error.state}`, { defaultValue: t('ross1000.errors.request_failed') });
  const refused = isAxiosError(error) ? (error.response?.data as { code?: unknown; area?: unknown } | undefined) : undefined;
  const area = istatAreaText(refused?.area);
  if (area) return t(area);
  return rossProblemText(typeof refused?.code === 'string' ? refused.code : 'request_failed', t);
}

export const rossProblemText = (code: string, t: TFunction): string =>
  t(`ross1000.errors.${CODE.test(code) ? code : 'request_failed'}`, { defaultValue: t('ross1000.errors.request_failed') });
