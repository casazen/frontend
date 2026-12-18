import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { STAY_STEP_KEYS, STAY_TASK_TYPES, type StayStepKey, type StayTaskType } from '@/types/stay-journey.types';

export interface OpenTask {
  type: StayTaskType | null;
  step: StayStepKey | null;
  bookingId: string;
}

function isTaskType(value: string | null): value is StayTaskType {
  return value !== null && (STAY_TASK_TYPES as readonly string[]).includes(value);
}

function isStep(value: string | null): value is StayStepKey {
  return value !== null && (STAY_STEP_KEYS as readonly string[]).includes(value);
}

/**
 * The open task lives in the address (`?task=identity&booking=<id>`, or `?step=identity` on the booking itself), so the link can be shared
 * and the page behind keeps its filters and scroll: closing removes only these parameters.
 */
export function readOpenTask(params: URLSearchParams, bookingOfPage?: string): OpenTask | null {
  const task = params.get('task');
  const booking = params.get('booking');
  if (isTaskType(task) && booking) return { type: task, step: null, bookingId: booking };
  const step = params.get('step');
  if (bookingOfPage && isStep(step)) return { type: isTaskType(step) ? step : null, step, bookingId: bookingOfPage };
  return null;
}

export function withTask(params: URLSearchParams, type: StayTaskType, bookingId: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete('step');
  next.set('task', type);
  next.set('booking', bookingId);
  return next;
}

export function withoutTask(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete('task');
  next.delete('booking');
  next.delete('step');
  return next;
}

export function taskHref(pathname: string, type: StayTaskType, bookingId: string): string {
  return `${pathname}?${withTask(new URLSearchParams(), type, bookingId)}`;
}

export function useTaskPanelParams(bookingOfPage?: string) {
  const [params, setParams] = useSearchParams();
  const open = readOpenTask(params, bookingOfPage);
  const openTask = useCallback((type: StayTaskType, bookingId: string) => setParams((current) => withTask(current, type, bookingId)), [setParams]);
  const openStep = useCallback((step: StayStepKey) => setParams((current) => {
    const next = withoutTask(current);
    next.set('step', step);
    return next;
  }), [setParams]);
  const close = useCallback(() => setParams((current) => withoutTask(current)), [setParams]);
  return { open, openTask, openStep, close };
}
