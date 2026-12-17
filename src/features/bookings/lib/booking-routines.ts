import { readCondition, type RuleDraft } from '@/lib/routine-model';
import { nightsBetween, romeDateOf } from '@/lib/stay-dates';
import type { Booking, Routine } from '@/types';
import { bookingNights, stayDateOf } from './booking-price';

function matches(rule: RuleDraft, booking: Booking) {
  const { fieldId, operator, single, list } = rule;
  if (fieldId === 'propertyId' || fieldId === 'channel') {
    const value = fieldId === 'propertyId' ? booking.propertyId : booking.source;
    if (!value) return false;
    const options = operator === 'in' || operator === 'notIn' ? list : [single];
    const included = options.some(option => value.toLowerCase() === option.trim().toLowerCase());
    return operator === 'in' || operator === 'equals' ? included : !included;
  }

  // For channel bookings createdAt records the import, not when the guest booked.
  if (fieldId === 'bookingLeadTime' && !['Manual', 'Direct', 'Local'].includes(booking.source ?? '')) return false;
  const count = fieldId === 'guestCount' ? booking.numberOfGuests
    : fieldId === 'stayDuration' ? bookingNights(booking)
      : nightsBetween(romeDateOf(booking.createdAt), stayDateOf(booking.checkInDate));
  switch (operator) {
    case 'equals': return count === Number(single);
    case 'greaterThan': return count > Number(single);
    case 'lessThan': return count < Number(single);
    case 'between': return count >= Number(rule.low) && count <= Number(rule.high);
    default: return false;
  }
}

export function activeStayRoutines(routines: readonly Routine[], booking: Booking): Routine[] {
  return routines.filter(routine => {
    if (!routine.active || routine.testMode || routine.eventType === 'WeeklyRecurrence') return false;
    const condition = readCondition(routine.conditionJson);
    if (condition.kind !== 'rules') return false;
    if (!condition.rules.length) return true;
    return condition.operator === 'AND'
      ? condition.rules.every(rule => matches(rule, booking))
      : condition.rules.some(rule => matches(rule, booking));
  });
}
