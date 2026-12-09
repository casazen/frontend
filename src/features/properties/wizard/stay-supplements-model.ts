import { MINOR_MAX_AGE } from '@/lib/tourist-tax';
import type { ChildRateBand } from '@/types';

export const MAX_CHILD_BANDS = 3;
export const MAX_SUPPLEMENT = 1000;

export interface ChildBandDraft {
  fromAge: string;
  toAge: string;
  amount: string;
}

export const CHILD_AGES: readonly number[] = Array.from({ length: MINOR_MAX_AGE + 1 }, (_, age) => age);

export function childBandDraftsFromServer(bands: readonly ChildRateBand[] | undefined): ChildBandDraft[] {
  return (bands ?? []).map((band) => ({
    fromAge: String(band.fromAge),
    toAge: String(band.toAge),
    amount: band.amountPerNight > 0 ? String(band.amountPerNight) : '',
  }));
}

function parseAge(text: string): number | null {
  if (!/^\d{1,2}$/.test(text.trim())) return null;
  const age = Number(text);
  return age <= MINOR_MAX_AGE ? age : null;
}

/** An empty amount is a free band: it is how the host says «gratis». */
export function parseSupplement(text: string): number | null {
  const value = text.trim();
  if (value === '') return 0;
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(value)) return null;
  const amount = Number(value.replace(',', '.'));
  return amount <= MAX_SUPPLEMENT ? amount : null;
}

export const isBlankBand = (draft: ChildBandDraft): boolean => draft.fromAge === '' && draft.toAge === '' && draft.amount.trim() === '';

export function childRateBands(drafts: readonly ChildBandDraft[]): ChildRateBand[] {
  const bands: ChildRateBand[] = [];
  for (const draft of drafts) {
    const fromAge = parseAge(draft.fromAge);
    const toAge = parseAge(draft.toAge);
    const amountPerNight = parseSupplement(draft.amount);
    if (fromAge !== null && toAge !== null && fromAge <= toAge && amountPerNight !== null) bands.push({ fromAge, toAge, amountPerNight });
  }
  return bands.sort((a, b) => a.fromAge - b.fromAge);
}

export function childBandProblem(
  drafts: readonly ChildBandDraft[],
  index: number,
): { field: 'fromAge' | 'toAge' | 'amount'; message: string } | null {
  const draft = drafts[index]!;
  if (isBlankBand(draft)) return null;
  const fromAge = parseAge(draft.fromAge);
  if (fromAge === null) return { field: 'fromAge', message: 'propertyWizard.validation.childBands.age' };
  const toAge = parseAge(draft.toAge);
  if (toAge === null) return { field: 'toAge', message: 'propertyWizard.validation.childBands.age' };
  if (toAge < fromAge) return { field: 'toAge', message: 'propertyWizard.validation.childBands.order' };
  if (parseSupplement(draft.amount) === null) return { field: 'amount', message: 'propertyWizard.validation.childBands.amount' };
  const overlaps = drafts.some((other, position) => {
    if (position >= index) return false;
    const otherFrom = parseAge(other.fromAge);
    const otherTo = parseAge(other.toAge);
    return otherFrom !== null && otherTo !== null && fromAge <= otherTo && otherFrom <= toAge;
  });
  return overlaps ? { field: 'fromAge', message: 'propertyWizard.validation.childBands.overlap' } : null;
}
