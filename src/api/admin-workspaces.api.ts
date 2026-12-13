import { ApiClient } from '@/api/client';
import type { AdminWorkspace, PagedResult } from '@/types';

export interface AdminWorkspaceQuery {
  page: number;
  pageSize: number;
  search?: string;
  subscriptionStatus?: string;
  planTier?: string;
}

export function getAdminWorkspaces(params: AdminWorkspaceQuery, signal?: AbortSignal) {
  return ApiClient.get<PagedResult<AdminWorkspace>>('/admin/workspaces', params, { signal });
}
