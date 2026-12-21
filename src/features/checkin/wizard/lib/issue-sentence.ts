import type { CheckInIssue, CheckInWizardState } from '@/types/checkin-wizard.types';
import { ISSUE_FIELD_LABEL_KEYS, ISSUE_TEXT_KEYS } from './checkin-wizard-model';

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

export function guestLabel(state: CheckInWizardState, position: number | null, t: TranslateFn): string {
  const guest = position === null ? undefined : state.guests.find((candidate) => candidate.position === position);
  const name = `${guest?.firstName ?? ''} ${guest?.lastName ?? ''}`.trim();
  return name || t('checkin.guestHeading', { index: (position ?? 0) + 1 });
}

export function issueSentence(issue: CheckInIssue, state: CheckInWizardState, t: TranslateFn): string {
  if (issue.field === 'guests') return t('checkin.wizard.checks.issue.noGuests');
  const registered = state.guests.filter((guest) => guest.saved).length;
  const key = ISSUE_TEXT_KEYS[issue.code] ?? 'checkin.wizard.checks.issue.unknown';
  const field = t(ISSUE_FIELD_LABEL_KEYS[issue.field ?? ''] ?? 'checkin.wizard.field.unknown');
  return t(key, {
    guest: guestLabel(state, issue.position, t),
    field,
    declared: state.booking.declaredGuests,
    registered,
  });
}
