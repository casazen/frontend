import type { ServiceRequest } from '@/types/service-request';

export function closedWithRefund(request: Pick<ServiceRequest, 'status' | 'cancelledBy' | 'cancellationReason'>) {
  return request.status === 'Annullato' && request.cancelledBy === 'System' && request.cancellationReason === 'DisputeResolved';
}
