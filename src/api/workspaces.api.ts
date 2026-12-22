import { ApiClient } from './client';

export interface WorkspaceOption {
  id: string;
  name: string;
  primary: boolean;
}

export function listWorkspaces() {
  return ApiClient.get<WorkspaceOption[]>('/users/me/workspaces');
}
