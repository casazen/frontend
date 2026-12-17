import type { PendingVerification } from '@/types/verification.types';

// A verification waiting for the guest's new photo stays listed, but nothing in it is for the operator until the photo comes.
export const awaitsGuest = (item: Pick<PendingVerification, 'stage'>) => item.stage === 'awaiting_guest';

export const toReview = <T extends Pick<PendingVerification, 'stage'>>(items: readonly T[] | undefined): T[] =>
  Array.isArray(items) ? items.filter((item) => !awaitsGuest(item)) : [];
