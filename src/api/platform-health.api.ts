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

const SERVICE_UNAVAILABLE = 503;

export const PlatformHealthApi = {
  // The readiness answers 503 with the same body when a dependency is down: that is the answer the console has to show, not an error.
  getReadiness: async (): Promise<PlatformHealth> => {
    const response = await axios.get<PlatformHealth>('/health/ready', {
      validateStatus: (status) => (status >= 200 && status < 300) || status === SERVICE_UNAVAILABLE,
    });
    return { ...response.data, checks: response.data.checks ?? [] };
  },
};
