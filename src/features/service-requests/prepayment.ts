import type { ServiceRequest } from '@/types/service-request';

export function needsAuthorization(request: Pick<ServiceRequest, 'requiresPrepayment' | 'paymentStatus' | 'status'>) {
  return request.requiresPrepayment && request.status === 'Richiesto' && request.paymentStatus !== 'Authorized';
}

export function awaitingStripe(request: ServiceRequest | undefined) {
  if (!request) return false;
  const payable = needsAuthorization(request) || request.status === 'PresoInCarico' || request.status === 'Completato';
  return payable && (!request.paymentStatus || request.paymentStatus === 'Requested' || request.paymentStatus === 'Processing');
}
