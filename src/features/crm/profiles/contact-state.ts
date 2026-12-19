import type { CrmLegalBasis, CrmProfileListItem } from '@/types/crm.types';

/**
 * Where the e-mail of a guest stands for marketing, in the words a host uses: reachable by the guest's consent, reachable
 * because the guest booked directly (the soft opt-in of art. 130 c. 4 of the privacy code), to confirm, service only, unsubscribed,
 * undeliverable (the e-mails bounced or were reported as spam: the guest did not ask anything), or no contact at all.
 */
export type ContactState = 'consent' | 'softOptIn' | 'toConfirm' | 'serviceOnly' | 'unsubscribed' | 'undeliverable' | 'noContact';

export interface ContactStateFacts {
  hasAddress: boolean;
  basis: CrmLegalBasis;
  reachable: boolean;
  suppressed?: boolean;
  undeliverable?: boolean;
  otaForward?: boolean;
}

/**
 * A consent and a soft opt-in alike reach campaigns only once the guest confirmed the address (the double opt-in): until then, and while
 * the guest has not withdrawn, the address is one to confirm, whatever its origin (a form, a direct booking, an imported list).
 */
export function contactStateOf({
  hasAddress,
  basis,
  reachable,
  suppressed = false,
  undeliverable = false,
  otaForward = false,
}: ContactStateFacts): ContactState {
  if (suppressed) return undeliverable ? 'undeliverable' : 'unsubscribed';
  if (!hasAddress) return 'noContact';
  if (reachable) return basis === 'SoftOptIn' ? 'softOptIn' : 'consent';
  if (otaForward) return 'serviceOnly';

  switch (basis) {
    case 'Consent':
    case 'SoftOptIn':
      return 'toConfirm';
    case 'ServiceOnly':
      return 'serviceOnly';
    default:
      return 'noContact';
  }
}

export function profileEmailState(profile: CrmProfileListItem): ContactState {
  const reason = profile.emailReachabilityReason;
  return contactStateOf({
    hasAddress: profile.emailMasked !== '',
    basis: profile.emailBasis,
    reachable: profile.emailReachable,
    suppressed: reason === 'suppressed' || reason === 'undeliverable',
    undeliverable: reason === 'undeliverable',
    otaForward: reason === 'ota_forward',
  });
}
