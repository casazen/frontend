import type { TFunction } from 'i18next';
import { isAxiosError } from 'axios';
import { getProblemCode } from '@/lib/api-errors';

const LINK_FAILURES: Readonly<Record<string, string>> = { payment_link_amount_invalid: 'amount', payment_link_unavailable: 'unavailable' };

export function linkFailureOf(error: unknown, t: TFunction): string {
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  return t(`bookingWorkspace.paymentLink.errors.${LINK_FAILURES[code ?? ''] ?? 'generic'}`);
}
