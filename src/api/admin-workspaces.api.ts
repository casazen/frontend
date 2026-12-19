import { ApiClient } from '@/api/client';
import type { AdminWorkspace, PagedResult } from '@/types';

export interface AdminWorkspaceQuery {
  page: number;
  pageSize: number;
  search?: string;
  subscriptionStatus?: string;
  planTier?: string;
  longRentInternal?: boolean;
}

export function getAdminWorkspaces(params: AdminWorkspaceQuery, signal?: AbortSignal) {
  return ApiClient.get<PagedResult<AdminWorkspace>>('/admin/workspaces', params, { signal });
}

export function setLongRentInternal(orgId: string, enabled: boolean) {
  return ApiClient.put<{ orgId: string; enabled: boolean }>(`/admin/orgs/${encodeURIComponent(orgId)}/long-rent-internal`, { enabled });
}
