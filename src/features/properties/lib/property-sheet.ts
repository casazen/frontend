import { requiresItalianCin } from '@/lib/cin-format';
import type { PropertyStatus } from '@/lib/status-dictionary';
import type { CinStatus } from '@/types';

/**
 * The tabs of the page of a property (SR-07d). The old page had six (`info`, `photos`, `pricing`, `ical`, `documents`, `cin`)
 * and the dashboard, the wizards and the emails link to them with `?tab=`: those values keep opening the right place.
 * `pricing` is a section of the overview now, `cin` a section of Documenti e adempimenti.
 */
export type PropertyPanel = 'info' | 'photos' | 'activity' | 'ical' | 'documents';

export function propertyPanelOf(value: string | null): PropertyPanel {
  switch (value) {
    case 'photos':
    case 'activity':
    case 'ical':
    case 'documents':
      return value;
    case 'cin':
      return 'documents';
    default:
      return 'info';
  }
}

export const PRICING_SECTION_ID = 'property-pricing';

export type PropertyNextStepKind =
  | 'suspended'
  | 'completeActivation'
  | 'reactivate'
  | 'cinMissing'
  | 'cinInvalid'
  | 'addPhotos'
  | 'allInOrder';

export interface PropertyNextStepFacts {
  status: PropertyStatus;
  cinStatus: CinStatus;
  country?: string;
  photoCount: number;
  canWrite: boolean;
}

export function nextStepOf({ status, cinStatus, country, photoCount, canWrite }: PropertyNextStepFacts): PropertyNextStepKind {
  if (status === 'Suspended') return 'suspended';
  if (status === 'Pending') return 'completeActivation';
  if (status === 'Paused') return 'reactivate';
  if (requiresItalianCin(country) && cinStatus === 'Missing') return 'cinMissing';
  if (requiresItalianCin(country) && cinStatus === 'Invalid') return 'cinInvalid';
  return photoCount === 0 && canWrite ? 'addPhotos' : 'allInOrder';
}

export function isActivationStep(kind: PropertyNextStepKind): boolean {
  return kind === 'suspended' || kind === 'completeActivation';
}
