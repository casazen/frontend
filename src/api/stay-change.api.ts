import { ApiClient } from './client';
import type { GuestStayChangeState, HostStayChangeState, StayChangeInput, StayChangeQuote } from '@/types/stay-change.types';

const ofPortal = (path: string) => `${path}/stay-change`;
const ofBooking = (bookingId: string) => `/bookings/${encodeURIComponent(bookingId)}/guest-stay-change`;

/** `path` is the address of one stay in the guest portal: the link of the guest is the only access. */
export const guestStayChangeApi = {
  get: (path: string, signal?: AbortSignal) => ApiClient.get<GuestStayChangeState>(ofPortal(path), undefined, { public: true, signal }),
  quote: (path: string, input: StayChangeInput) => ApiClient.post<StayChangeQuote>(`${ofPortal(path)}/quote`, input, { public: true }),
  request: (path: string, input: StayChangeInput, expectedTotal: number) => ApiClient.post<void>(ofPortal(path), { ...input, expectedTotal }, { public: true }),
  answerOffer: (path: string, offerId: string, answer: 'accept' | 'decline') =>
    ApiClient.post<void>(`${ofPortal(path)}/offer/${encodeURIComponent(offerId)}/${answer}`, undefined, { public: true }),
};

export const hostStayChangeApi = {
  get: (bookingId: string) => ApiClient.get<HostStayChangeState>(ofBooking(bookingId)),
  decide: (bookingId: string, changeId: string, decision: 'approve' | 'decline') => ApiClient.post<void>(`${ofBooking(bookingId)}/${encodeURIComponent(changeId)}/${decision}`),
  withdrawOffer: (bookingId: string, offerId: string) => ApiClient.post<void>(`${ofBooking(bookingId)}/offer/${encodeURIComponent(offerId)}/withdraw`),
};
