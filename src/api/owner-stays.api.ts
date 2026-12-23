import type { OwnerStay } from '@/types';
import { ApiClient } from './client';

export interface OwnerStayForAgency {
  stay: OwnerStay;
  ownerName: string;
  autoApprove: boolean;
}

export type OwnerStayDecisionKind = 'approve' | 'reject' | 'retry-sync';

const BASE = '/owner-stays';

export const ownerStaysApi = {
  list: () => ApiClient.get<OwnerStayForAgency[]>(BASE),
  decide: (stayId: string, decision: OwnerStayDecisionKind) => ApiClient.post<OwnerStayForAgency>(`${BASE}/${encodeURIComponent(stayId)}/${decision}`),
};
