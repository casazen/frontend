import type { QueryClient } from '@tanstack/react-query';

export function refreshSupplierRequests(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['supplier', 'agenda'] });
  void queryClient.invalidateQueries({ queryKey: ['supplier', 'availability'] });
  void queryClient.invalidateQueries({ queryKey: ['service-requests'] });
  void queryClient.invalidateQueries({ queryKey: ['supplier', 'inbox'] });
  void queryClient.invalidateQueries({ queryKey: ['supplier', 'dashboard'] });
}
