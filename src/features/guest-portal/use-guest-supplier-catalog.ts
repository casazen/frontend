import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { GUEST_ORDER_REFRESH_MS, orderNeedsUpdates, type GuestSupplierOrder } from './guest-supplier-order-model';

export interface GuestSupplierOffer {
  id: string;
  serviceName: string;
  supplierName: string;
  category: string;
  summary: string | null;
  photoUrl?: string | null;
  priceCents: number | null;
  commissionBasisPoints: number;
  currency?: string;
}

export interface GuestPublishedService extends Pick<GuestSupplierOffer, 'id' | 'serviceName' | 'supplierName' | 'summary' | 'currency'> {
  totalCents: number | null;
  category?: string;
  photoUrl?: string | null;
}

export interface GuestSupplierCatalog {
  publishedServices?: GuestPublishedService[];
  environment: string;
  offers: GuestSupplierOffer[];
  /** The stay days with a free slot per offer, sent only when a card checkout reserves the supplier's agenda. */
  availability?: Record<string, string[]> | null;
  orders: GuestSupplierOrder[];
}

export const guestSupplierCatalogKey = (endpoint: string) => ['guest-supplier-orders', endpoint];

export function useGuestSupplierCatalog(endpoint: string, enabled = true) {
  return useQuery({
    queryKey: guestSupplierCatalogKey(endpoint),
    queryFn: ({ signal }) => ApiClient.get<GuestSupplierCatalog>(endpoint, undefined, { public: true, signal }),
    enabled,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data?.orders.some(orderNeedsUpdates) ? GUEST_ORDER_REFRESH_MS : false,
  });
}

export const offerTotalCents = (offer: Pick<GuestSupplierOffer, 'priceCents' | 'commissionBasisPoints'>) =>
  offer.priceCents == null ? null : offer.priceCents + Math.round(offer.priceCents * offer.commissionBasisPoints / 10000);

/** Stripe refuses a charge under 50 cents, so an offer that would cost less cannot be paid by card. */
export function orderableOffers(catalog: GuestSupplierCatalog | undefined) {
  const stripe = catalog?.environment === 'stripe-sandbox' || catalog?.environment === 'stripe-live';
  const offers = catalog?.offers ?? [];
  return stripe ? offers.filter((offer) => { const total = offerTotalCents(offer); return total === null || total >= 50; }) : offers;
}

export interface GuestSupplierSlot { startUtc: string; endUtc: string; remainingCapacity: number }

export function useGuestSupplierSlots(endpoint: string, offerId: string, day: string, enabled: boolean, now: number) {
  const availability = useQuery({
    queryKey: ['guest-supplier-slots', endpoint, offerId, day],
    enabled,
    queryFn: ({ signal }) => ApiClient.get<{ durationMinutes: number; slots: GuestSupplierSlot[] }>(
      `${endpoint}/${encodeURIComponent(offerId)}/slots`, { day }, { public: true, signal }),
    retry: false, gcTime: 0, refetchInterval: 30_000,
  });
  const slots = (availability.data?.slots ?? []).filter((slot) => slot.remainingCapacity > 0 && Date.parse(slot.startUtc) > now);
  return { availability, slots };
}
