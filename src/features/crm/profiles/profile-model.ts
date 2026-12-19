import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { formatDay } from '@/features/crm/lib/crm-format';
import { useProperties } from '@/queries/use-properties';
import type { CrmProfileDetail } from '@/types/crm.types';

export type PropertyPhotos = ReadonlyMap<string, readonly string[]>;

/** Where each part of the profile starts, for the index of the panel over the list. */
export const PROFILE_SECTION_IDS = {
  summary: 'crm-profile-summary',
  contacts: 'crm-profile-contacts',
  figures: 'crm-profile-figures',
  history: 'crm-profile-history',
} as const;

export function usePropertyPhotos(enabled: boolean): PropertyPhotos {
  const properties = useProperties({ mode: 'short' }, { enabled });
  return useMemo<PropertyPhotos>(
    () => new Map(Array.isArray(properties.data) ? properties.data.map((property) => [property.id, property.photoUrls] as const) : []),
    [properties.data],
  );
}

export function profileSince(profile: CrmProfileDetail, t: TFunction, language: string): string {
  const since = formatDay(profile.firstStayAt, language);
  return since ? t('crm.detail.since', { date: since }) : t('crm.detail.noStayYet');
}
