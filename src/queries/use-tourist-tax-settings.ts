import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { touristTaxSettingsApi } from '@/api/tourist-tax-settings.api';

const PAYMENT_SETTINGS_KEY = ['org-settings', 'tourist-tax'] as const;

export function useTouristTaxInUse() {
  return useQuery({ queryKey: ['tourist-tax', 'in-use'], queryFn: () => touristTaxSettingsApi.inUse() });
}

export function useTouristTaxPaymentSettings() {
  return useQuery({ queryKey: PAYMENT_SETTINGS_KEY, queryFn: () => touristTaxSettingsApi.get(), retry: false });
}

export function useSaveTouristTaxPaymentSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: touristTaxSettingsApi.save,
    onSuccess: (saved) => client.setQueryData(PAYMENT_SETTINGS_KEY, saved),
  });
}
