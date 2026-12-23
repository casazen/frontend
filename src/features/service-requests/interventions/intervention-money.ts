import { exactMoney } from '@/lib/exact-money';
import type { ServiceRequest } from '@/types/service-request';
import { hostAmountCents } from '../long-rent/long-rent-request-model';

export const requestMoney = (cents: number, request: Pick<ServiceRequest, 'price'>, language: string) => exactMoney(cents, language, request.price?.currency);

export function exactPriceText(request: ServiceRequest, language: string): string | null {
  const cents = hostAmountCents(request);
  return cents === null || cents === undefined ? null : requestMoney(cents, request, language);
}
