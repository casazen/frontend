import type { PagedResult } from './users.types';

export type DocumentType = 'Passport' | 'IdentityCard' | 'DriversLicense' | 'Other';
export type Gender = 'Male' | 'Female' | 'Other';

export type GuestListStatus = 'All' | 'InHouse' | 'ArrivingSoon' | 'Returning' | 'MarketingConsent';
export type GuestListSort = 'Recent' | 'Name' | 'NextArrival' | 'LastStay' | 'TotalSpent' | 'Stays';
export type GuestMarketingConsent = 'Granted' | 'Refused' | 'ToAsk';

export interface GuestStayReference {
  bookingId: string;
  propertyId: string;
  propertyName: string;
  propertyCode: string | null;
  checkInDate: string;
  checkOutDate: string;
}

/**
 * A row of `POST api/guests/search`. The fields after `createdAt` come only with the backend flag `GuestListInsights`; `email`,
 * `phoneNumber` and the consent are `null` for a caller who may not read the personal data of the guests.
 */
export interface GuestSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phoneNumber: string | null;
  city: string;
  country: string;
  createdAt: Date | string;
  language?: string | null;
  staysCount?: number | null;
  isInHouse?: boolean | null;
  nextStay?: GuestStayReference | null;
  lastStay?: GuestStayReference | null;
  totalSpent?: number | null;
  totalSpentCurrency?: string | null;
  marketingConsent?: GuestMarketingConsent | null;
  marketingConsentChannels?: string[] | null;
}

export interface GuestListCounts {
  all: number;
  inHouse: number;
  arrivingSoon: number;
  returning: number;
  marketingConsent: number;
}

export interface GuestListPage extends PagedResult<GuestSummary> {
  counts?: GuestListCounts | null;
  personalDataHidden?: boolean | null;
}

export interface Guest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;

  dateOfBirth?: Date | string;
  placeOfBirth: string;
  nationality: string;
  gender?: Gender;
  documentType?: DocumentType;
  documentNumberMasked: string | null;
  documentIssueDate?: Date | string;
  documentExpiryDate?: Date | string;
  documentIssuingCountry: string;
  hasDocumentScan: boolean;

  notes: string;

  dataProcessingConsentDate?: Date | string;
  consentDate?: Date | string;
  consentVersion: string;
  marketingConsent: boolean;
  marketingConsentDate?: Date | string;
  dataRetentionExpiryDate?: Date | string;
  dataProcessingPurpose: string;
  erasureRequested: boolean;
  erasureRequestedDate?: Date | string;
  dataAnonymizedDate?: Date | string;
  isDeleted: boolean;
  deletedAt?: Date | string;
  deletionReason: string;

  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface GuestDocumentNumber {
  guestId: string;
  documentNumber: string;
}

export interface GuestListParams {
  search?: string;
  page?: number;
  pageSize?: number;
  status?: GuestListStatus;
  country?: string;
  language?: string;
  propertyId?: string;
  sort?: GuestListSort;
  /** A marketing group (`GuestSegment`): only who may read guests and work on the marketing filters by one. */
  segmentId?: string;
}

export interface CreateGuestDto {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  dateOfBirth?: Date | string;
  placeOfBirth?: string;
  nationality?: string;
  documentType?: DocumentType;
  documentNumber?: string;
  documentIssueDate?: Date | string;
  documentExpiryDate?: Date | string;
  documentIssuingCountry?: string;
  gender?: Gender;
  notes?: string;
}

export type UpdateGuestDto = Partial<CreateGuestDto>;
