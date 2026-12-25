export interface StayChangeQuote {
  previousTotal: number;
  newTotal: number;
  currency: string;
}

export interface StayChangeInput {
  arrival: string;
  departure: string;
  adults: number;
  childrenAges: number[];
}

/** A change of the stay the guest asked for, or an offer the guest accepted: the two share the id. */
export interface StayChange extends StayChangeQuote {
  id: string;
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  createdAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
}

/** Other dates or guests proposed to the guest, still waiting for an answer. */
export interface StayOffer extends StayChangeQuote {
  id: string;
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  expiresAt: string;
}

export type StayOfferOutcome = 'accepted' | 'accepted_to_confirm' | 'declined' | 'expired' | 'withdrawn' | 'unavailable';

/** The last offer that is over, for a few days and only while no other one is open. */
export interface ClosedStayOffer {
  id: string;
  status: StayOfferOutcome;
  closedAt: string;
  checkIn: string;
  checkOut: string;
  total: number;
  currency: string;
}

export interface GuestStayChangeState {
  canRequest: boolean;
  adults: number;
  children: number;
  latest: StayChange | null;
  offer?: StayOffer | null;
  lastOffer?: ClosedStayOffer | null;
}

export interface HostStayChangeState {
  pending: StayChange | null;
  offer?: StayOffer | null;
  lastOffer?: ClosedStayOffer | null;
}
