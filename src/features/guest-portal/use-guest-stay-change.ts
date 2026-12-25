import { useQuery } from '@tanstack/react-query';
import { guestStayChangeApi } from '@/api/stay-change.api';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ClosedStayOffer, GuestStayChangeState } from '@/types/stay-change.types';

const WHILE_AN_ANSWER_IS_DUE_MS = 15_000;

function answerIsDue({ latest, offer }: GuestStayChangeState): boolean {
  return Boolean(offer) || Boolean(latest && !latest.approvedAt && !latest.rejectedAt);
}

export function useGuestStayChange(path: string, enabled = true) {
  return useQuery({
    queryKey: [`${path}/stay-change`],
    queryFn: ({ signal }) => guestStayChangeApi.get(path, signal),
    enabled,
    retry: false,
    gcTime: 0,
    refetchInterval: ({ state }) => state.data && answerIsDue(state.data) ? WHILE_AN_ANSWER_IS_DUE_MS : false,
  });
}

/** How the last offer ended, for the guest. A change the guest asked for after it makes the offer old news. */
export function closedOfferOf({ offer, lastOffer, latest }: GuestStayChangeState): ClosedStayOffer | null {
  if (offer || !lastOffer) return null;
  const askedLater = latest && latest.id !== lastOffer.id && Date.parse(latest.createdAt) > Date.parse(lastOffer.closedAt);
  return askedLater ? null : lastOffer;
}

export function offerDeadline(language: string, expiresAt: string): string {
  return formatRomeDateTime(expiresAt, language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
