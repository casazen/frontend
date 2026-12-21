import type { AudienceReason } from './campaign.types';
import type { PagedResult } from './users.types';

/**
 * The CRM profiles of the guests, as `POST api/crm/guests/search` and `GET api/crm/guests/{id}` send them. Every enumeration is
 * written by name, as in the rest of the API. None of these types has a document, a birth date, a place of birth, a co-guest or any other
 * field of the Alloggiati registration, and none ever will: the CRM screens never show or ask for them.
 */

export type CrmLegalBasis = 'None' | 'ServiceOnly' | 'SoftOptIn' | 'Consent';

export type CrmProfileSort = 'lastStay' | 'spend' | 'stays' | 'name';

export interface CrmProfileListItem {
  directOrigins?: string[] | null;
  id: string;
  displayName: string;
  country: string;
  language: string;
  totalStays: number;
  totalSpend: number;
  firstStayAt: string | null;
  lastStayAt: string | null;
  channels: string[];
  tags: string[];
  emailMasked: string;
  emailBasis: CrmLegalBasis;
  emailReachable: boolean;
  whatsappBasis: CrmLegalBasis;
  hasMergeProposal: boolean;
  /** Why the e-mail of `emailMasked` may not be used for marketing; `null` when it may, or when there is no e-mail. */
  emailReachabilityReason: CrmReachabilityReason | null;
  /** Only in the members of a group (`segmentId`): the reason of the guest in the audience of the group. */
  audienceReason?: AudienceReason | null;
  /** The e-mail contact a confirmation request goes to, when `canRequestConfirmation`. */
  bestEmailContactId?: string | null;
  canRequestConfirmation?: boolean;
}

export interface CrmProfileListParams {
  search?: string;
  country?: string;
  language?: string;
  channel?: string;
  tag?: string;
  minStays?: number;
  reachableByEmail?: boolean;
  /** The members of a group, with `marketingAudienceInsights` on; `audienceReason` narrows them to one reason. */
  segmentId?: string;
  audienceReason?: AudienceReason;
  sort?: CrmProfileSort;
  page?: number;
  pageSize?: number;
}

export type CrmProfileList = PagedResult<CrmProfileListItem>;

export type CrmContactChannel = 'Email' | 'Phone' | 'WhatsApp';

type CrmContactConfirmation = 'Unconfirmed' | 'Pending' | 'Confirmed';

export type CrmContactOrigin = 'OtaForward' | 'CheckIn' | 'DirectBooking' | 'Manual' | 'OctorateContactInfo' | 'WelcomePage' | 'GuestPage' | 'Imported';

export type CrmReachabilityReason = 'suppressed' | 'undeliverable' | 'ota_forward' | 'not_confirmed' | 'no_basis' | 'channel_not_available';

export type CrmGroupKind = 'Single' | 'Couple' | 'Family' | 'Group';

type CrmBookingStatus = 'Pending' | 'Confirmed' | 'CheckedIn' | 'CheckedOut' | 'Cancelled';

export interface CrmProfileStay {
  origin?: string | null;
  bookingId: string;
  propertyId: string;
  propertyName: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  channel: string;
  /** The name of the portal for a source that has no value of its own (`OtherChannel`); `null` otherwise. */
  channelLabel: string | null;
  status: CrmBookingStatus;
  total: number;
  adults: number;
  children: number;
  advanceDays: number | null;
}

interface CrmChannelTotal {
  directOrigins?: string[] | null;
  channel: string;
  stays: number;
  spend: number;
}

interface CrmPropertyTotal {
  propertyId: string;
  propertyName: string;
  stays: number;
}

interface CrmProfileTotals {
  stays: number;
  spend: number;
  averageSpend: number;
  averageAdvanceDays: number | null;
  byChannel: CrmChannelTotal[];
  byProperty: CrmPropertyTotal[];
  averageAdults: number;
  averageChildren: number;
  typicalGroup: CrmGroupKind | null;
}

interface CrmReviewEntry {
  rating: number;
  publishedAt: string;
}

interface CrmReviewSummary {
  count: number;
  averageRating: number | null;
  latest: CrmReviewEntry[];
}

export interface CrmContact {
  id: string;
  channel: CrmContactChannel;
  origin: CrmContactOrigin;
  confirmation: CrmContactConfirmation;
  legalBasis: CrmLegalBasis;
  basisVersion: string;
  basisRecordedAt: string | null;
  isSuppressed: boolean;
  isOtaForward: boolean;
  value: string;
  marketable: boolean;
  reachabilityReason: CrmReachabilityReason | null;
  /** Whether the host may ask the guest to confirm this address: an e-mail with a consent or a soft opt-in, not confirmed yet, not withdrawn. */
  canRequestConfirmation: boolean;
}

export interface CrmProfileDetail {
  id: string;
  displayName: string;
  /** The guest record the name comes from, so that the screen can open it; `null` when none the caller reaches has a name. */
  primaryGuestId: string | null;
  country: string;
  language: string;
  firstStayAt: string | null;
  lastStayAt: string | null;
  tags: string[];
  stays: CrmProfileStay[];
  staysTruncated: boolean;
  totals: CrmProfileTotals;
  reviews: CrmReviewSummary;
  contacts: CrmContact[];
  mergeProposalCount: number;
}

export interface SetCrmTagsRequest {
  tags: string[];
}

export interface SendConfirmationResult {
  sent: boolean;
}

export interface ImportedConfirmationsResult {
  queued: number;
  remaining: number;
}
