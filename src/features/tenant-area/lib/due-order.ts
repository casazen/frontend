import type { TenantDue } from '@/types';
import { rentBreakdown } from '@/features/leases/lib/rent-breakdown';

export function awaitingPaymentCheck(due: TenantDue): boolean {
  return due.status === 'Processing' || Boolean(due.declaration && !['Rejected', 'Superseded'].includes(due.declaration.status));
}

function priority(due: TenantDue) {
  if (due.status === 'Paid' || due.status === 'Cancelled' || rentBreakdown(due).residual <= 0.01) return 3;
  if (awaitingPaymentCheck(due)) return 2;
  return due.isOverdue ? 0 : 1;
}

export function dueOrder(a: TenantDue, b: TenantDue) {
  return priority(a) - priority(b) || a.dueDate.localeCompare(b.dueDate);
}
