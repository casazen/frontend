import type { BillingSubscriptionStatus } from './billing.types';
import type { PlanTier } from './org.types';

// The directory returns enum names, while the shared subscription badge uses Stripe codes.
export const SUBSCRIPTION_CODES = {
  Active: 'active',
  Trialing: 'trialing',
  PastDue: 'past_due',
  Incomplete: 'incomplete',
  Unpaid: 'unpaid',
  Canceled: 'canceled',
  None: 'none',
} as const satisfies Record<string, BillingSubscriptionStatus>;

export interface AdminWorkspace {
  isAgency?: boolean;
  id: string;
  name: string;
  slug: string;
  orgType: 'Host' | 'Supplier';
  isActive: boolean;
  contactEmail: string | null;
  createdAt: string;
  activeMembers: number;
  planTier: PlanTier;
  paidTier: PlanTier;
  effectiveTier: PlanTier;
  availablePlanTiers: PlanTier[];
  managedByStripe: boolean;
  subscriptionStatus: keyof typeof SUBSCRIPTION_CODES;
  currentPeriodEnd: string | null;
  billingCountry: string | null;
  invoiceCount: number;
  /** Price list 3.8 name of the plan (backend `PlanCatalogV38`). */
  planName?: string;
  legacyPlan?: boolean;
  /** Present only with the backend `LongRentInternal` flag on. */
  longRentInternal?: boolean;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  totalWorkspaces: number;
  activeWorkspaces: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  unpaidSubscriptions: number;
  totalInvoices: number;
  taxReview: number;
  sdiManualRequired: number;
  sdiQueued: number;
  sdiReady: number;
  sdiReview: number;
  sdiRejected: number;
  sdiDelivered: number;
  sdiFailed: number;
  sdiPending: number;
  sdiSubmitted: number;
  sdiManualIssued: number;
  monthInvoices: number;
  monthGrossEur: number;
}

export interface CinComplianceItem {
  propertyId: string;
  propertyName: string;
  ownerId: string;
  ownerEmail: string;
  ownerName?: string | null;
  orgId?: string | null;
  orgName?: string | null;
  cinCode: string | null;
  cinStatus: 'valid' | 'missing' | 'invalid';
  city: string;
}

export interface JobStatus {
  jobName: string;
  cronExpression: string;
  lastRun: string | null;
  lastStatus: 'Succeeded' | 'Failed' | 'Processing' | 'Enqueued' | 'Unknown';
  nextRun: string | null;
}
