import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertySheetApi } from '@/api/property-sheet.api';
import type { PropertyAccessFieldInput, PropertyPlannerIdentity } from '@/types/property-sheet.types';
import { PROPERTIES_KEY } from './use-properties';

const COMPLETENESS_KEY = 'property-completeness';
const GROUPS_KEY = ['property-groups'] as const;
const ACCESS_FIELDS_KEY = 'property-access-fields';

export function usePropertyCompleteness(propertyId: string, enabled = true) {
  return useQuery({
    queryKey: [COMPLETENESS_KEY, propertyId],
    queryFn: () => propertySheetApi.completeness(propertyId),
    enabled: enabled && propertyId !== '',
    retry: false,
  });
}

export function usePropertyGroups(enabled = true) {
  return useQuery({ queryKey: GROUPS_KEY, queryFn: () => propertySheetApi.groups(), enabled, staleTime: 60_000 });
}

type GroupInput = { name: string; color: string };

export function useSavePropertyGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: GroupInput }) => (id ? propertySheetApi.updateGroup(id, body) : propertySheetApi.createGroup(body)),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: GROUPS_KEY }),
      client.invalidateQueries({ queryKey: ['bookings', 'calendar'] }),
    ]),
  });
}

export function useDeletePropertyGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => propertySheetApi.deleteGroup(id),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: GROUPS_KEY }),
      client.invalidateQueries({ queryKey: [PROPERTIES_KEY] }),
      client.invalidateQueries({ queryKey: ['bookings', 'calendar'] }),
    ]),
  });
}

export function useSavePlannerIdentity(propertyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PropertyPlannerIdentity) => propertySheetApi.savePlannerIdentity(propertyId, body),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: [PROPERTIES_KEY] }),
      client.invalidateQueries({ queryKey: [COMPLETENESS_KEY, propertyId] }),
      client.invalidateQueries({ queryKey: GROUPS_KEY }),
      client.invalidateQueries({ queryKey: ['bookings', 'calendar'] }),
    ]),
  });
}

export function usePropertyAccessFields(propertyId: string, enabled = true) {
  return useQuery({
    queryKey: [ACCESS_FIELDS_KEY, propertyId],
    queryFn: () => propertySheetApi.accessFields(propertyId),
    enabled: enabled && propertyId !== '',
  });
}

export function useAccessPlaceholders(propertyId: string, enabled = true) {
  return useQuery({
    queryKey: [ACCESS_FIELDS_KEY, propertyId, 'placeholders'],
    queryFn: () => propertySheetApi.accessPlaceholders(propertyId),
    enabled: enabled && propertyId !== '',
  });
}

export function useSaveAccessField(propertyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: PropertyAccessFieldInput }) =>
      id ? propertySheetApi.saveAccessField(propertyId, id, body) : propertySheetApi.addAccessField(propertyId, body),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: [ACCESS_FIELDS_KEY, propertyId] }),
      client.invalidateQueries({ queryKey: [COMPLETENESS_KEY, propertyId] }),
    ]),
  });
}

export function useDeleteAccessField(propertyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (fieldId: string) => propertySheetApi.deleteAccessField(propertyId, fieldId),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: [ACCESS_FIELDS_KEY, propertyId] }),
      client.invalidateQueries({ queryKey: [COMPLETENESS_KEY, propertyId] }),
    ]),
  });
}

export function useSavePlannerIdentities() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (changes: { id: string; body: PropertyPlannerIdentity }[]) => {
      for (const { id, body } of changes) await propertySheetApi.savePlannerIdentity(id, body);
    },
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: [PROPERTIES_KEY] }),
      client.invalidateQueries({ queryKey: [COMPLETENESS_KEY] }),
      client.invalidateQueries({ queryKey: GROUPS_KEY }),
      client.invalidateQueries({ queryKey: ['bookings', 'calendar'] }),
    ]),
  });
}
