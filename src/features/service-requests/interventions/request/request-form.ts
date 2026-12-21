import { useMemo } from 'react';
import { useFormContext, useWatch, type UseFormSetValue } from 'react-hook-form';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { orderStaysForRequest } from '@/features/service-requests/lib/stays';
import type { Booking } from '@/types';
import { todayInRome } from '@/lib/stay-dates';
import { usePropertyBookings } from '@/queries/use-bookings';
import { useProperties } from '@/queries/use-properties';
import { turnoverWindow, type RequestValues, type TurnoverWindow } from './request-model';

export type SetValue = UseFormSetValue<RequestValues>;

export const NO_SERVICE: Partial<RequestValues> = {
  serviceId: '',
  serviceName: '',
  serviceMinutes: null,
  serviceEstimateCents: null,
  serviceRequiresQuote: false,
  servicePriceFromCents: null,
  servicePriceUnit: '',
  startTime: '',
};

export const NO_SUPPLIER: Partial<RequestValues> = { ...NO_SERVICE, supplierOrgId: '', supplierName: '' };

export function assign(setValue: SetValue, values: Partial<RequestValues>) {
  (Object.keys(values) as (keyof RequestValues)[]).forEach((name) => {
    setValue(name, values[name] as never, { shouldDirty: true });
  });
}

export function useUpcomingStays(propertyId: string, linkedStay?: Booking) {
  const bookings = usePropertyBookings(propertyId || undefined);
  const today = todayInRome();
  const stays = useMemo(() => {
    const upcoming = orderStaysForRequest(bookings.data ?? [], today).filter((stay) => stayDateOf(stay.checkOutDate) >= today);
    if (linkedStay && linkedStay.propertyId === propertyId && linkedStay.status !== 'Cancelled' && !upcoming.some((stay) => stay.id === linkedStay.id)) {
      return [linkedStay, ...upcoming];
    }
    return upcoming;
  }, [bookings.data, today, linkedStay, propertyId]);
  return { stays, all: bookings.data };
}

/** The hours advised for a turnover on the chosen day, from the stays and the check-out and check-in hours of the property. */
export function useTurnoverWindow(stays: readonly Booking[]): TurnoverWindow | null {
  const { control } = useFormContext<RequestValues>();
  const [propertyId, category, day] = useWatch({ control, name: ['propertyId', 'category', 'day'] });
  const properties = useProperties({ mode: 'short' });
  const property = properties.data?.find(candidate => candidate.id === propertyId);
  const checkInFrom = property?.checkInFrom?.slice(0, 5);
  const checkOutBy = property?.checkOutBy?.slice(0, 5);
  return useMemo(() => category === 'cleaning'
    ? turnoverWindow(day, stays, { checkOutBy, checkInFrom })
    : null, [category, day, stays, checkOutBy, checkInFrom]);
}
