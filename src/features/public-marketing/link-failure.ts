import { isAxiosError } from 'axios';
import { getProblemCode } from '@/lib/api-errors';

/**
 * Why the call with the signed values of a link of an e-mail did not go through, in the terms the pages of the links use:
 * - `expired`: the link is older than its validity (`link_expired`): a more recent e-mail, or the property, has a new one;
 * - `invalid`: the link is not complete, was changed or was never issued (`invalid_signature`, `signature_missing`, `invalid_timestamp`, a missing value);
 * - `notFound`: the signature is good but the contact is gone (`contact_not_found`, the confirmation only);
 * - `suppressed`: the signature is good but the person opted out, so nothing is confirmed and the opt-out stands (`contact_suppressed`, 409,
 *   the confirmation only): trying again can never work, so the page offers no button;
 * - `undeliverable`: the same, but the address was suppressed after a bounce or a spam report (`contact_undeliverable`, 409): the page must not
 *   tell the person they opted out;
 * - `retry`: no answer or the server failed (network, timeout, 5xx, 429): the same link works if it is tried again.
 */
export type LinkFailure = 'expired' | 'invalid' | 'notFound' | 'suppressed' | 'undeliverable' | 'retry';

const INVALID_LINK_CODES: ReadonlySet<string> = new Set([
  'invalid_signature',
  'signature_missing',
  'invalid_timestamp',
  'email_hash_missing',
  'expires_at_missing',
  'org_id_missing',
]);

export function linkFailureOf(error: unknown): LinkFailure {
  if (!isAxiosError(error) || !error.response) return 'retry';

  const { status, data } = error.response;
  const code = getProblemCode(data);
  if (code === 'link_expired') return 'expired';
  if (code === 'contact_not_found') return 'notFound';
  if (code === 'contact_undeliverable') return 'undeliverable';
  if (code === 'contact_suppressed' || status === 409) return 'suppressed';
  if ((code !== undefined && INVALID_LINK_CODES.has(code)) || status === 400 || status === 422) return 'invalid';
  return 'retry';
}
