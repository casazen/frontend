import { expect, it } from 'vitest';
import type { LongRentDeadline } from '@/types';
import { upcomingDeadlines } from '../overview-model';

function deadline(type: LongRentDeadline['type'], day: number): LongRentDeadline {
  return {
    type, date: '2027-01-' + String(day).padStart(2, '0'), daysFromToday: day, isOverdue: false,
    leaseId: String(day), propertyId: 'p', propertyName: 'Demo', tenantFirstName: null, tenantLastName: null,
    installmentId: type === 'Rent' ? String(day) : null, amount: type === 'Rent' ? 100 : null,
  };
}

it('keeps the original contract preview and the nearest rent when many rents come first', () => {
  const contracts = [deadline('Notice', 5), deadline('LeaseEnd', 6), deadline('Questura', 7), deadline('RliRegistration', 8)];
  const rents = [4, 3, 2, 1].map(day => deadline('Rent', day));
  expect(upcomingDeadlines([...contracts, ...rents])).toEqual([rents[3], ...contracts]);
  expect(upcomingDeadlines(rents)).toEqual([...rents].reverse());
  expect(upcomingDeadlines([])).toEqual([]);
});
