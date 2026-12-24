import type { WorkItem } from '@/features/dashboard/lib/work-model';

/** The conversation to answer. A review is answered in public, from its own page. */
export function threadKeyOf({ row, bookingId }: WorkItem): string | null {
  const thread = row.source?.thread;
  if (thread) return 'threadKey' in thread ? (thread.kind === 'Review' ? null : thread.threadKey) : `direct:${thread.bookingId}`;
  if (row.activityType !== 'MessageToReply') return null;
  const activity = row.source?.activity;
  if (activity?.entityType === 'OtaMessageThread' && activity.entityId) return `ota:${activity.entityId}`;
  return bookingId ? `direct:${bookingId}` : null;
}
