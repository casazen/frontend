import { ApiClient } from '@/api/client';

export interface DesignPartnerCode {
  code: string;
  percentOff: number;
  durationMonths: number;
}

export const DesignPartnerApi = {
  check: (code: string): Promise<DesignPartnerCode> => ApiClient.post<DesignPartnerCode>('/billing/design-partner/check', { code }),
};
