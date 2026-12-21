export const PROPERTY_SHEET_SECTIONS = [
  'general', 'texts', 'photos', 'spaces', 'amenities', 'pricing', 'houseRules', 'access', 'owner', 'compliance', 'operations', 'messages', 'channels',
] as const;
export type PropertySheetSection = (typeof PROPERTY_SHEET_SECTIONS)[number];

export type PropertySectionStatus = 'Complete' | 'ToComplete' | 'Optional' | 'NotIncluded';

export interface PropertyTimeValue {
  value: string | null;
  source: 'Property' | 'Agency';
}

export interface PropertyCompleteness {
  propertyId: string;
  complete: number;
  total: number;
  sections: { key: PropertySheetSection; status: PropertySectionStatus; count: number | null; missing: string[] }[];
  times?: { checkInFrom: PropertyTimeValue; checkInTo: PropertyTimeValue; checkOutBy: PropertyTimeValue };
}

export interface PropertyGroup {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  propertyCount: number;
}

export interface PropertyPlannerIdentity {
  shortCode: string | null;
  plannerName: string | null;
  groupId: string | null;
}

export type AccessFieldType = 'Secret' | 'Text' | 'Link' | 'Number';
export type AccessFieldVisibility = 'Internal' | 'VerifiedGuest' | 'Public';
export type AccessTranslationStatus = 'Written' | 'AutoTranslated' | 'ToReview' | 'Missing';

export interface PropertyAccessField {
  id: string;
  key: string;
  label: string;
  type: AccessFieldType;
  visibility: AccessFieldVisibility;
  sortOrder: number;
  placeholder: string;
  value: string | null;
  secretSet: boolean;
  secretSetAt: string | null;
  secretSetBy: string | null;
  translations: { language: string; value: string; status: AccessTranslationStatus }[];
  warnings: string[];
}

export interface PropertyAccessFieldInput {
  key: string;
  label: string;
  type: AccessFieldType;
  visibility: AccessFieldVisibility;
  value: string | null;
  sortOrder?: number;
  translations?: { language: string; value: string }[];
}

export interface AccessPlaceholder {
  placeholder: string;
  label: string;
  secret: boolean;
}
