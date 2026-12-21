import { ApiClient } from '@/api/client';
import type { AdminOverview, CinComplianceItem, JobStatus, Entitlement } from '@/types';

interface BackendPagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export type AdminOtaStatus = 'failed' | 'neverSynced' | 'synced';

interface AdminOtaSyncItem {
  id: string;
  propertyName: string;
  platform: string;
  lastSyncAt: string | null;
}

export interface CinComplianceQuery {
  page?: number;
  pageSize?: number;
  cinStatus?: 'valid' | 'missing' | 'invalid';
}

export interface CinCompliancePagedResult {
  items: CinComplianceItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface DemoEnvironmentStatus {
  available: boolean;
  enabled: boolean;
  templateVersion: string;
  lastResetAt: string | null;
  showcaseProperties: number;
  scenarios: string[];
}

export interface DemoOrgListItem {
  id: string;
  name: string;
  slug: string;
}

export interface DemoComplianceResult {
  propertiesSeen: number;
  published: number;
  alreadyComplete: number;
  filled: number;
}

export type DemoVerificationStatus = 'created' | 'no_stay' | 'photos_off';

export interface DemoVerificationResult {
  status: DemoVerificationStatus;
  bookingId: string | null;
  propertyName: string | null;
  checkInDate: string | null;
}

export interface DemoResetResult {
  removed: number;
  created: number;
  unpublishedRemoved: number;
}

/** The files sent to the SDI intermediary in a month for one organization (`GET api/admin/sdi-usage`): each is billed by the intermediary, a refused one too. */
export interface SdiOrgUsage {
  orgId: string;
  orgName: string;
  /** `CasaZen` or `Own`, as the organization has it now. */
  channel: string;
  attempts: number;
  accepted: number;
  refused: number;
}

export interface SdiUsage {
  year: number;
  month: number;
  attempts: number;
  accepted: number;
  organizations: SdiOrgUsage[];
}

/** Where a new organization came from at signup (`GET api/admin/signup-attributions`, newest first). */
export interface SignupAttribution {
  orgId: string;
  recordedAt: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  comuneCode: string | null;
  comuneName: string | null;
  landingPath: string | null;
  referrerHost: string | null;
}

export const AdminApi = {
  getSignupAttributions: (days: number, page: number, pageSize: number) =>
    ApiClient.get<BackendPagedResult<SignupAttribution>>('/admin/signup-attributions', { days, page, pageSize }),

  getOverview: (): Promise<AdminOverview> =>
    ApiClient.get<AdminOverview>('/admin/overview'),

  getCinCompliance: (params?: CinComplianceQuery): Promise<CinCompliancePagedResult> =>
    ApiClient.get<BackendPagedResult<CinComplianceItem>>('/admin/cin-compliance', params).then(
      (res) => ({
        items: res.items ?? [],
        totalCount: res.totalCount ?? 0,
        page: res.page ?? 1,
        pageSize: res.pageSize ?? 20,
      }),
    ),

  getOtaSync: (status: AdminOtaStatus, page: number, pageSize: number) =>
    ApiClient.get<BackendPagedResult<AdminOtaSyncItem>>('/admin/ota-sync', { status, page, pageSize }),

  getJobs: (): Promise<JobStatus[]> =>
    ApiClient.get<JobStatus[]>('/admin/jobs'),

  updateOrgPlan: (orgId: string, planTier: string): Promise<Entitlement> =>
    ApiClient.patch<Entitlement>(`/admin/orgs/${orgId}/plan`, { planTier }),

  getDemoStatus: (): Promise<DemoEnvironmentStatus> =>
    ApiClient.get<DemoEnvironmentStatus>('/admin/demo'),

  listDemoOrgs: (): Promise<DemoOrgListItem[]> =>
    ApiClient.get<DemoOrgListItem[]>('/admin/demo/orgs'),

  setDemoEnabled: (enabled: boolean): Promise<DemoEnvironmentStatus> =>
    ApiClient.put<DemoEnvironmentStatus>('/admin/demo/enabled', { enabled }),

  applyDemoCompliance: (orgId: string): Promise<DemoComplianceResult> =>
    ApiClient.post<DemoComplianceResult>(`/admin/demo/orgs/${orgId}/compliance`),

  addDemoVerification: (orgId: string): Promise<DemoVerificationResult> =>
    ApiClient.post<DemoVerificationResult>(`/admin/demo/orgs/${orgId}/verification`),

  resetDemoShowcase: (orgId: string, confirmation: string, removeUnpublished: boolean): Promise<DemoResetResult> =>
    ApiClient.post<DemoResetResult>(`/admin/demo/orgs/${orgId}/reset`, { confirmation, removeUnpublished }),

  getSdiUsage: (year: number, month: number): Promise<SdiUsage> =>
    ApiClient.get<SdiUsage>('/admin/sdi-usage', { year, month }),
};
