/**
 * Where a channel stands for the guest of a booking (`GuestMarketingStates` of the backend). The page reads it, it does
 * not guess: nothing is shown as ticked unless the guest ticked it.
 * - `none`: no contact of the guest on the channel;
 * - `pending`: a consent or a soft opt-in waits for the confirmation of the address (e-mail only);
 * - `confirmed`: the guest consented or is on soft opt-in (and, for e-mail, confirmed);
 * - `soft_opt_in`: the address is on soft opt-in (art. 130 c. 4) and not confirmed: the guest was told, not asked, gets no
 *   offer until the address is confirmed, and can object;
 * - `service_only`: the contact is used for the stay only, never for offers;
 * - `withdrawn`: the guest withdrew or objected: nothing is sent, and nothing brings it back;
 * - `undeliverable`: e-mails to the address bounced or were reported as spam (or the provider blocks it): nothing is sent, and the guest did
 *   not choose it, so the page must not say they did.
 */
export type GuestMarketingState = 'none' | 'pending' | 'confirmed' | 'soft_opt_in' | 'service_only' | 'withdrawn' | 'undeliverable';

interface GuestMarketingEmail {
  state: GuestMarketingState;
  maskedAddress: string | null;
  canResend: boolean;
}

interface GuestMarketingWhatsapp {
  state: GuestMarketingState;
  maskedPhone: string | null;
}

export interface GuestMarketing {
  marketingConsentVersion: string | null;
  softOptInNoticeVersion: string | null;
  email: GuestMarketingEmail;
  whatsapp: GuestMarketingWhatsapp;
}

/**
 * What the guest changes (`PUT`): a channel that is left out stays as it is. A channel that is named must say `enabled`: the API refuses a body
 * without it, because the opt-out it would be taken for is final.
 */
export interface GuestMarketingChange {
  email?: { enabled: boolean; address?: string };
  whatsapp?: { enabled: boolean; phone?: string };
  consentVersion?: string;
  language?: 'it' | 'en';
}

export interface GuestMarketingResend {
  sent: boolean;
}
