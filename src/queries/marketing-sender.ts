import { useQuery } from '@tanstack/react-query';
import { marketingStudioApi } from '@/api/marketing-studio.api';

export const MARKETING_SENDER_KEY = ['marketing-sender'];

export function useMarketingSender() {
  return useQuery({ queryKey: MARKETING_SENDER_KEY, queryFn: marketingStudioApi.sender, retry: false });
}
