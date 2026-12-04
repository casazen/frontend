import type { Segment } from '@/types/campaign.types';

export type SegmentUsage = Pick<Segment, 'campaignCount' | 'contentCount' | 'usedByNewsletter'>;

export const isSegmentInUse = (segment: SegmentUsage): boolean =>
  (segment.campaignCount ?? 0) > 0 || (segment.contentCount ?? 0) > 0 || segment.usedByNewsletter === true;
