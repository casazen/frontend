import { useQuery, type QueryClient } from '@tanstack/react-query';
import { propertyActivationServicesApi } from '@/api/property-activation.api';
export type { PropertyConnectionState } from '@/api/property-activation.api';

const options = {
  queryKey: ['property-activation-connections'] as const,
  queryFn: propertyActivationServicesApi.connections,
  staleTime: 0,
};

export function usePropertyConnections({ enabled = true } = {}) {
  return useQuery({
    ...options,
    enabled,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data?.some(row => row.preparationStatus && row.preparationStatus !== 'Ready') ? 30_000 : false,
  });
}

export function fetchPropertyConnections(client: QueryClient) {
  return client.fetchQuery(options);
}
