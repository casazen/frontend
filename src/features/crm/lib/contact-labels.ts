import type { TFunction } from 'i18next';
import type { CrmContact } from '@/types/crm.types';

/**
 * The words of the contacts of a profile: where a contact came from, what it may be used for, whether the guest confirmed it, and
 * why it is or is not marketable. The keys are written out, so that the i18n test finds a missing translation; a value the app does not
 * know yet (the server is newer) is shown as it came.
 */
const ORIGINS: ReadonlyArray<{ origin: string; labelKey: string }> = [
  { origin: 'OtaForward', labelKey: 'crm.contacts.origin.OtaForward' },
  { origin: 'CheckIn', labelKey: 'crm.contacts.origin.CheckIn' },
  { origin: 'DirectBooking', labelKey: 'crm.contacts.origin.DirectBooking' },
  { origin: 'Manual', labelKey: 'crm.contacts.origin.Manual' },
  { origin: 'OctorateContactInfo', labelKey: 'crm.contacts.origin.OctorateContactInfo' },
  { origin: 'WelcomePage', labelKey: 'crm.contacts.origin.WelcomePage' },
  { origin: 'GuestPage', labelKey: 'crm.contacts.origin.GuestPage' },
  { origin: 'Imported', labelKey: 'crm.contacts.origin.Imported' },
];

const BASES: ReadonlyArray<{ basis: string; labelKey: string }> = [
  { basis: 'Consent', labelKey: 'crm.contacts.basis.Consent' },
  { basis: 'SoftOptIn', labelKey: 'crm.contacts.basis.SoftOptIn' },
  { basis: 'ServiceOnly', labelKey: 'crm.contacts.basis.ServiceOnly' },
  { basis: 'None', labelKey: 'crm.contacts.basis.None' },
];

const CONFIRMATIONS: ReadonlyArray<{ confirmation: string; labelKey: string }> = [
  { confirmation: 'Confirmed', labelKey: 'crm.contacts.confirmation.Confirmed' },
  { confirmation: 'Pending', labelKey: 'crm.contacts.confirmation.Pending' },
  { confirmation: 'Unconfirmed', labelKey: 'crm.contacts.confirmation.Unconfirmed' },
];

const CHANNELS: ReadonlyArray<{ channel: string; labelKey: string }> = [
  { channel: 'Email', labelKey: 'crm.contacts.channel.Email' },
  { channel: 'Phone', labelKey: 'crm.contacts.channel.Phone' },
  { channel: 'WhatsApp', labelKey: 'crm.contacts.channel.WhatsApp' },
];

const REASONS: ReadonlyArray<{ reason: string; sentenceKey: string }> = [
  { reason: 'suppressed', sentenceKey: 'crm.contacts.reachability.suppressed' },
  { reason: 'undeliverable', sentenceKey: 'crm.contacts.reachability.undeliverable' },
  { reason: 'ota_forward', sentenceKey: 'crm.contacts.reachability.otaForward' },
  { reason: 'not_confirmed', sentenceKey: 'crm.contacts.reachability.notConfirmed' },
  { reason: 'no_basis', sentenceKey: 'crm.contacts.reachability.noBasis' },
  { reason: 'channel_not_available', sentenceKey: 'crm.contacts.reachability.channelNotAvailable' },
];

export function originLabel(t: TFunction, origin: string): string {
  const known = ORIGINS.find((entry) => entry.origin === origin);
  return known ? t(known.labelKey) : origin;
}

export function basisLabel(t: TFunction, basis: string): string {
  const known = BASES.find((entry) => entry.basis === basis);
  return known ? t(known.labelKey) : basis;
}

export function confirmationLabel(t: TFunction, confirmation: string): string {
  const known = CONFIRMATIONS.find((entry) => entry.confirmation === confirmation);
  return known ? t(known.labelKey) : confirmation;
}

export function contactChannelLabel(t: TFunction, channel: string): string {
  const known = CHANNELS.find((entry) => entry.channel === channel);
  return known ? t(known.labelKey) : channel;
}

/**
 * Whether the contact may be written to for marketing, as one sentence: the reason when there is one, else that it may. The reason comes
 * first because `marketable` alone does not say it: the server sends `marketable: true` AND `channel_not_available` for a WhatsApp or
 * phone number with the guest's consent (the consent is there, but nothing of CasaZen sends on that channel yet), and "you can write to
 * them" would be false. A reason the app does not know yet still gets a sentence that says it may not. An address given for a booking or a
 * stay is reachable with no confirmation, so the sentence says why instead of «they confirmed»; the soft opt-in also says its limit (offers on
 * the host's own stays and similar services).
 */
export function reachabilitySentence(
  t: TFunction,
  contact: Pick<CrmContact, 'marketable' | 'reachabilityReason' | 'origin' | 'confirmation' | 'legalBasis'>,
): string {
  if (contact.reachabilityReason === 'not_confirmed' && contact.origin === 'Imported') return t('crm.contacts.reachability.importNotConfirmed');
  if (contact.reachabilityReason) {
    const known = REASONS.find((entry) => entry.reason === contact.reachabilityReason);
    return t(known ? known.sentenceKey : 'crm.contacts.reachability.unknown');
  }
  if (!contact.marketable) return t('crm.contacts.reachability.unknown');
  if (contact.confirmation === 'Confirmed') return t('crm.contacts.reachability.marketable');
  return t(contact.legalBasis === 'SoftOptIn' ? 'crm.contacts.reachability.softOptIn' : 'crm.contacts.reachability.givenForStay');
}
