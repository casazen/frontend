import type { ReportSuiteAnswer, ReportSuiteDays } from '@/api/report-suite.api';

export interface MarginAmounts {
  stayCount: number;
  revenue: number;
  channelCosts: number;
  serviceCosts: number;
  toOwners: number | null;
  toAgency: number | null;
  margin: number | null;
}

export interface MarginTotals {
  amounts: MarginAmounts;
  agencyPerProperty: number | null;
  serviceCostPerStay: number | null;
  cleaningRecovered: number | null;
  extraordinaryCount: number;
  extraordinaryAmount: number;
}

export interface ReportMonths {
  closed: number;
  total: number;
  open: string[];
}

export interface MarginsAnswer extends ReportSuiteAnswer {
  view: {
    total: MarginTotals;
    previous: MarginTotals | null;
    rows: { propertyId: string; propertyName: string; amounts: MarginAmounts }[];
    topCosts: { id: string; propertyId: string; propertyName: string; day: string; category: string; name: string | null; supplier: string | null; amount: number }[];
    months: ReportMonths | null;
    gaps: { staysWithoutChannelCost: number; staysWithEstimatedChannelCost: number; costsWithoutAmount: number; costsInOtherCurrency: number };
    ownersHidden: boolean;
  };
}

export type PaidWith = 'Channel' | 'Card' | 'BankTransfer' | 'Cash' | 'PayPal';
export type BalanceAge = 'NotYetDue' | 'UpTo30Days' | 'From31To60Days' | 'Over60Days';
export type BalanceAction = 'None' | 'Remind' | 'RecordPayment' | 'SendPaymentLink';

export interface CashFigures {
  collected: number;
  paymentCount: number;
  refunded: number;
  refundCount: number;
  averageDaysToCollect: number | null;
}

export interface ReportBalance {
  bookingId: string;
  bookingCode: string;
  guestName: string | null;
  propertyId: string;
  propertyName: string;
  source: string;
  checkIn: string;
  checkOut: string;
  daysOverdue: number;
  amount: number;
  action: BalanceAction;
  paymentLinkSentAt: string | null;
}

export interface CollectionsAnswer extends ReportSuiteAnswer {
  view: {
    total: CashFigures;
    previous: CashFigures | null;
    paidWith: { method: PaidWith; amount: number; paymentCount: number; share: number | null }[];
    asOf: string;
    balances: ReportBalance[];
    aging: { age: BalanceAge; amount: number; stayCount: number; onlyGuestName: string | null }[];
    toCollect: number;
    overdue: number;
    overdueCount: number;
    overdueOver30Count: number;
    incoming: { amount: number; by: string | null; paymentCount: number };
  };
}

export interface GuestFigures {
  averageRating: number | null;
  reviewCount: number;
  medianReplyMinutes: number | null;
  replyCount: number;
  onlineCheckInRate: number | null;
  stayCount: number;
  returningRate: number | null;
  guestCount: number;
  extrasSold: number | null;
}

export interface GuestsAnswer extends ReportSuiteAnswer {
  view: {
    ratingsPeriod: ReportSuiteDays;
    total: GuestFigures;
    previous: GuestFigures | null;
    unanswered: { count: number; oldestDays: number | null };
    ratings: { propertyId: string; propertyName: string; rating: number; reviewCount: number }[];
    origins: { countryCode: string | null; share: number }[];
    categories: { category: string; rating: number; previous: number | null; ratingCount: number; bestProperty: string | null; worstProperty: string | null }[];
    amountsHidden: boolean;
  };
}

export interface OperationFigures {
  cleaningOnTimeRate: number | null;
  cleaningCount: number;
  filingsOnTimeRate: number | null;
  filingCount: number;
  medianSupplierAnswerMinutes: number | null;
  disputeCount: number;
  doneByCasaZen: number;
  doneByTeam: number;
}

export interface FilingCount {
  done: number;
  onTime: number;
  total: number;
}

export interface OperationsAnswer extends ReportSuiteAnswer {
  view: {
    total: OperationFigures;
    previous: OperationFigures | null;
    openDisputes: number;
    suppliers: { supplierId: string; supplierName: string; jobs: number; onTimeRate: number | null; medianAnswerMinutes: number | null; averageCost: number | null; disputes: number }[];
    alloggiati: FilingCount;
    istatMonths: FilingCount;
    touristTaxPeriods: FilingCount;
    doneByMonth: { month: string; byCasaZen: number; byTeam: number }[];
    amountsHidden: boolean;
  };
}

export interface OwnerFigures {
  revenue: number;
  due: number;
  dueShare: number | null;
  ownerCount: number;
  propertyCount: number;
  ownNights: number;
  ownNightsValue: number | null;
}

export interface OwnersAnswer extends ReportSuiteAnswer {
  view: {
    total: OwnerFigures;
    previous: OwnerFigures | null;
    toTransfer: number;
    toTransferCount: number;
    statements: { sent: number; expected: number };
    months: ReportMonths | null;
    expiring: { mandateId: string; ownerId: string; ownerName: string | null; validTo: string }[];
    rows: { ownerId: string; ownerName: string | null; anonymized: boolean; propertyCount: number; revenue: number; due: number; duePerMonth: number; previousDue: number | null }[];
  };
}

export interface FilesAnswer extends ReportSuiteAnswer {
  view: {
    touristTaxOwed: number | null;
    taxableNights: number;
    touristTaxPaid: number | null;
    touristTaxToPay: number | null;
    withheld: number;
    previousWithheld: number | null;
    touristTaxHidden: boolean;
  };
}

export type ReportEmailFrequency = 'Monthly' | 'Weekly';

export interface ReportEmailSettings {
  enabled: boolean;
  recipientUserId: string;
  frequency: ReportEmailFrequency;
  overview: boolean;
  margins: boolean;
  collections: boolean;
  nextSendOn: string | null;
  recipients: { userId: string; email: string; isYou: boolean }[];
}

export type ReportEmailChoice = Pick<ReportEmailSettings, 'recipientUserId' | 'frequency' | 'overview' | 'margins' | 'collections'>;
