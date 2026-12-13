import type { DocumentRegime } from './fiscal-issuer.types';

export const SETTLEMENT_CHANNELS = ['Pms', 'Airbnb', 'BookingCom', 'BookingEngine', 'Expedia', 'HomeToGo', 'MarriottHv', 'Offline', 'PriceLabs', 'Vrbo', 'Other'] as const;
export type SettlementChannel = (typeof SETTLEMENT_CHANNELS)[number];

export const SETTLEMENT_DATE_REFERENCES = ['Arrival', 'Departure', 'Booking'] as const;
export type SettlementDateReference = (typeof SETTLEMENT_DATE_REFERENCES)[number];

export const MANAGER_PERCENT_BASES = ['StayOnly', 'StayAndFinalCleaning'] as const;
export type ManagerPercentBase = (typeof MANAGER_PERCENT_BASES)[number];

export const SETTLEMENT_PARTIES = ['PropertyManager', 'Owner'] as const;
export type SettlementParty = (typeof SETTLEMENT_PARTIES)[number];

export const SETTLEMENT_DOCUMENT_TARGETS = ['PropertyManager', 'Owner', 'None'] as const;
export type SettlementDocumentTarget = (typeof SETTLEMENT_DOCUMENT_TARGETS)[number];

export const SETTLEMENT_TAX_TREATMENTS = ['Include', 'Exclude'] as const;
export type SettlementTaxTreatment = (typeof SETTLEMENT_TAX_TREATMENTS)[number];

export const REVENUE_ITEM_FREQUENCIES = ['PerStay', 'PerNight'] as const;
export type RevenueItemFrequency = (typeof REVENUE_ITEM_FREQUENCIES)[number];

export const REVENUE_ITEM_GUEST_BASES = ['PerUnit', 'PerGuest'] as const;
export type RevenueItemGuestBasis = (typeof REVENUE_ITEM_GUEST_BASES)[number];

export const INVOICE_SERIES_PLACEMENTS = ['Prefix', 'Suffix', 'Hidden'] as const;
export type InvoiceSeriesPlacement = (typeof INVOICE_SERIES_PLACEMENTS)[number];

export interface SettlementRule {
  id: string | null;
  channels: SettlementChannel[];
  validFrom: string;
  validTo: string | null;
  dateReference: SettlementDateReference;
  managerPercent: number;
  priority?: number;
  minNights?: number | null;
  maxNights?: number | null;
  minimumFee?: number | null;
  maximumFee?: number | null;
  applyDocumentRouting?: boolean;
  percentBase: ManagerPercentBase;
  deductChannelCommission: boolean;
  deductVat: boolean;
  stayVatPercent: number | null;
  commissionsBorneBy: SettlementParty;
  withholdingOnCommissions: SettlementTaxTreatment;
  cedolareSecca: boolean;
  splitFeesInReceipt: boolean;
  cleaningIn: SettlementDocumentTarget;
  extrasIn: SettlementDocumentTarget;
  touristTaxIn: SettlementDocumentTarget;
  commissionsIn: SettlementDocumentTarget;
  channelCommissionVatPercent: number;
}

export interface RevenueItem {
  id: string | null;
  name: string;
  amount: number;
  vatPercent: number;
  frequency: RevenueItemFrequency;
  guestBasis: RevenueItemGuestBasis;
  includeIn: SettlementParty;
  withholdingTreatment: SettlementTaxTreatment;
  includeInManagerPercent: boolean;
  channels: SettlementChannel[];
  dateReference: SettlementDateReference;
  validFrom: string;
  validTo: string | null;
}

export const CHARGE_BASES = ['PreviousTaxable', 'Independent', 'PreviousTotal'] as const;

export interface PropertySettlementPreview {
  issues: string[];
  groups: {
    ownerId: string;
    owner: string;
    currency: string;
    closed: boolean;
    movement: number;
    lines: { type: string; description: string | null; amount: number; informational: boolean }[];
  }[];
}

export interface PercentCharge {
  basis?: (typeof CHARGE_BASES)[number];
  id: string | null;
  description: string;
  percent: number;
  onStay: boolean;
  onCommissions: boolean;
  onCleaning: boolean;
  vatPercent: number;
  percentIncludesVat: boolean;
  amountPerBooking: number | null;
  account: string | null;
  channels: SettlementChannel[];
  dateReference: SettlementDateReference;
  validFrom: string;
  validTo: string | null;
}

export interface ChannelCommission {
  id: string | null;
  channel: SettlementChannel;
  percent: number;
  validFrom: string;
  validTo: string | null;
}

export interface PropertySettlementSettings {
  rules: SettlementRule[];
  revenueItems: RevenueItem[];
  percentCharges: PercentCharge[];
  channelCommissions: ChannelCommission[];
}

export interface SettlementCompany {
  id: string;
  isOrganization: boolean;
  legalName: string | null;
  countryCode: string;
  documentRegime: DocumentRegime | null;
  vatNumber: string | null;
  fiscalCode: string | null;
  swissVatNumber: string | null;
  vatRegistered: boolean;
  addressStreet: string | null;
  addressCivic: string | null;
  postalCode: string | null;
  city: string | null;
  province: string | null;
  fatturaPaRegimeCode: string | null;
  issuerSdiRecipientCode: string | null;
  issuerPec: string | null;
  iban: string | null;
  bic: string | null;
  logoUrl: string | null;
  ownerInvoiceSeries: string | null;
  ownerInvoiceNumberDigits: number;
  ownerInvoiceSeriesPlacement: InvoiceSeriesPlacement;
  missingFields: string[];
}

export type SettlementCompanyCommand = Omit<SettlementCompany, 'id' | 'isOrganization' | 'logoUrl' | 'missingFields'>;

export interface SettlementCounters {
  companyId: string;
  year: number;
  slipLastNumber: number;
  ownerInvoiceSeries: string;
  ownerInvoiceLastNumber: number;
}

export interface SettlementCountersCommand {
  year: number;
  slipNextNumber: number | null;
  ownerInvoiceNextNumber: number | null;
}

/** `null` is the organization itself. */
export interface OwnerSettlementCompanies {
  slipCompanyId: string | null;
  invoiceCompanyId: string | null;
}
