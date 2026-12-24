import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { guestDuesOf, type GuestDue } from './guest-dues';

export function useGuestDues(booking: Booking | undefined, money: BookingMoney | undefined): GuestDue[] | null {
  const taxOwed = money?.lines.some((line) => line.kind === 'TouristTax' && line.settled === false) ?? false;
  const tax = useStayTouristTax(booking?.id ?? '', taxOwed && booking !== undefined).data;
  return booking && money ? guestDuesOf(booking, money, tax) : null;
}
