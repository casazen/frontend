import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertyStartingValuesApi } from '@/api/property-starting-values.api';
import type { PropertyStartingValues } from '@/types/property-starting-values.types';
import { PROPERTIES_KEY } from './use-properties';

const STARTING_VALUES_KEY = ['org-settings', 'property-defaults'] as const;

export function usePropertyStartingValues() {
  return useQuery({ queryKey: STARTING_VALUES_KEY, queryFn: () => propertyStartingValuesApi.get(), retry: false });
}

function useSaveStartingValues<T>(save: (body: T) => Promise<PropertyStartingValues>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (saved) => {
      client.setQueryData(STARTING_VALUES_KEY, saved);
      return Promise.all([
        client.invalidateQueries({ queryKey: ['org-settings'] }),
        client.invalidateQueries({ queryKey: [PROPERTIES_KEY] }),
      ]);
    },
  });
}

export const useSaveStartingFields = () => useSaveStartingValues(propertyStartingValuesApi.saveValues);
export const useSaveStartingPrices = () => useSaveStartingValues(propertyStartingValuesApi.savePrices);

export function usePreviewBulkSettings() {
  return useMutation({ mutationFn: propertyStartingValuesApi.previewBulk });
}

export function useApplyBulkSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: propertyStartingValuesApi.applyBulk,
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: [PROPERTIES_KEY] }),
      client.invalidateQueries({ queryKey: ['property-completeness'] }),
      client.invalidateQueries({ queryKey: ['bookings', 'calendar'] }),
    ]),
  });
}
