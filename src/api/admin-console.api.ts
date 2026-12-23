import { ApiClient } from '@/api/client';

export interface StaffNavCounts {
  invoicesToCheck: number;
  supplierDisputes: number;
  /** Left out unless the guided channel manager start is on. */
  assistRequests?: number;
  failedJobs: number;
  workspacesAttention: number;
}

export type StaffActivationState = 'no_property' | 'channels_to_connect' | 'to_complete' | 'active' | 'supplier_to_activate' | 'supplier_suspended';

export interface StaffNewWorkspace {
  orgId: string;
  name: string;
  /** Absent until the backend adds it to the dashboard read. */
  contactEmail?: string | null;
  createdAt: string;
  /** Absent with a backend older than the field. */
  orgType?: 'Host' | 'Supplier' | string;
  properties: number;
  activationState: StaffActivationState | string;
}

export interface StaffPlatformInvoicing {
  sandbox: boolean;
  channelReady: boolean;
  sendingEnabled: boolean;
  toCheck: number;
  rejected: number;
  lastSentAt: string | null;
}

export interface StaffDashboard {
  newWorkspaces: StaffNewWorkspace[];
  /** Present only with `platformFiscalAutomation` on. */
  platformInvoicing?: StaffPlatformInvoicing;
}

/** The light reads of the staff console (`StaffConsole` on; a 404 otherwise, AdminOnly). */
export const AdminConsoleApi = {
  getNavCounts: () => ApiClient.get<StaffNavCounts>('/admin/nav-counts'),
  getDashboard: () => ApiClient.get<StaffDashboard>('/admin/dashboard'),
};
