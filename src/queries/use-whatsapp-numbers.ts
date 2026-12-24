import { useQuery } from '@tanstack/react-query';
import { whatsAppSettingsApi } from '@/api/whatsapp-settings.api';

export const WHATSAPP_NUMBERS_QUERY_KEY = ['settings', 'whatsapp-numbers'] as const;

export function useWhatsAppNumbers(enabled = true) {
  return useQuery({ queryKey: WHATSAPP_NUMBERS_QUERY_KEY, queryFn: whatsAppSettingsApi.list, enabled });
}
