import { z } from 'zod';
import axios from '@/lib/axios';

export type PlatformHealthStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface PlatformHealthCheck {
  name: string;
  status: PlatformHealthStatus;
  description?: string;
}

export interface PlatformHealth {
  status: PlatformHealthStatus;
  commit?: string;
  checks: PlatformHealthCheck[];
}

const guidanceSchema = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('generated'),
    summary: z.string().min(1),
    steps: z.array(z.string().min(1)).min(2).max(5),
    verification: z.string().min(1),
  }),
  z.object({ outcome: z.enum(['resolved', 'notConfigured', 'budgetExceeded', 'unavailable']) }),
]);

type HealthGuidance = z.infer<typeof guidanceSchema>;

const SERVICE_UNAVAILABLE = 503;

export const PlatformHealthApi = {
  guidance: async (name: string, language: string, signal: AbortSignal): Promise<HealthGuidance> => {
    const response = await axios.post<unknown>(`/admin/health/${encodeURIComponent(name)}/guidance`, undefined, {
      headers: { 'Accept-Language': language },
      timeout: 45_000,
      signal,
    });
    return guidanceSchema.parse(response.data);
  },
  // The readiness answers 503 with the same body when a dependency is down: that is the answer the console has to show, not an error.
  getReadiness: async (): Promise<PlatformHealth> => {
    const response = await axios.get<PlatformHealth>('/health/ready', {
      validateStatus: (status) => (status >= 200 && status < 300) || status === SERVICE_UNAVAILABLE,
    });
    return { ...response.data, checks: response.data.checks ?? [] };
  },
};
