import type {
  AccessPlaceholder,
  PropertyAccessField,
  PropertyAccessFieldInput,
  PropertyCompleteness,
  PropertyGroup,
  PropertyPlannerIdentity,
} from '@/types/property-sheet.types';
import { ApiClient } from './client';

const property = (id: string) => `/properties/${encodeURIComponent(id)}`;

export const propertySheetApi = {
  completeness: (propertyId: string) => ApiClient.get<PropertyCompleteness>(`${property(propertyId)}/completeness`),

  savePlannerIdentity: (propertyId: string, body: PropertyPlannerIdentity) =>
    ApiClient.put<PropertyPlannerIdentity & { propertyId: string }>(`${property(propertyId)}/planner-identity`, body),

  groups: () => ApiClient.get<PropertyGroup[]>('/property-groups'),

  createGroup: (body: { name: string; color: string; sortOrder?: number }) => ApiClient.post<PropertyGroup>('/property-groups', body),

  updateGroup: (groupId: string, body: { name: string; color: string; sortOrder?: number }) =>
    ApiClient.put<PropertyGroup>(`/property-groups/${encodeURIComponent(groupId)}`, body),

  deleteGroup: (groupId: string) => ApiClient.delete<void>(`/property-groups/${encodeURIComponent(groupId)}`),

  accessFields: (propertyId: string) => ApiClient.get<PropertyAccessField[]>(`${property(propertyId)}/access-fields`),

  addAccessField: (propertyId: string, body: PropertyAccessFieldInput) =>
    ApiClient.post<PropertyAccessField>(`${property(propertyId)}/access-fields`, body),

  saveAccessField: (propertyId: string, fieldId: string, body: PropertyAccessFieldInput) =>
    ApiClient.put<PropertyAccessField>(`${property(propertyId)}/access-fields/${encodeURIComponent(fieldId)}`, body),

  deleteAccessField: (propertyId: string, fieldId: string) =>
    ApiClient.delete<void>(`${property(propertyId)}/access-fields/${encodeURIComponent(fieldId)}`),

  accessPlaceholders: (propertyId: string) => ApiClient.get<AccessPlaceholder[]>(`${property(propertyId)}/access-fields/placeholders`),
};
