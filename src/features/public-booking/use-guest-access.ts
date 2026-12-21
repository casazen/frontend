import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { guestSessionApi } from '@/api/guest-session.api';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemCode, getProblemMessage, getRetryAfterSeconds } from '@/lib/api-errors';
import { useGuestSession } from '@/queries/use-guest-session';
import type { GuestBookingEmailLookup, GuestBookingLookupPayload } from '@/types';

export function isGuestBookingNotFound(error: unknown): boolean {
  return (
    isAxiosError(error) &&
    error.response?.status === 404 &&
    getProblemCode(error.response.data) === 'guest_booking_not_found'
  );
}

export function useGuestAccess(siteSlug: string, onOpened?: (code: string) => void) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { session, openSession, closeSession } = useGuestSession(siteSlug);

  const open = (payload: GuestBookingLookupPayload) => {
    openSession.mutate(payload, { onSuccess: (opened) => onOpened?.(opened.bookingCode) });
  };

  const recoverPortal = useMutation({
    gcTime: 0,
    mutationFn: async (payload: GuestBookingEmailLookup) => {
      try {
        return await guestSessionApi.recoverPortal(payload);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (error, payload) => {
      if (isGuestBookingNotFound(error)) open(payload);
    },
  });

  const submit = (payload: GuestBookingLookupPayload) => {
    if (flags.guestPortal && 'email' in payload) {
      openSession.reset();
      recoverPortal.mutate(payload);
    } else {
      recoverPortal.reset();
      open(payload);
    }
  };

  const failureMessage = (error: unknown) => {
    const seconds = getRetryAfterSeconds(error);
    if (seconds !== undefined) {
      return t('publicBooking.guestBookings.rateLimited', { count: Math.max(1, Math.ceil(seconds / 60)) });
    }
    return getProblemMessage(error, t) ?? t('publicBooking.guestBookings.loadError');
  };

  const pending = openSession.isPending || recoverPortal.isPending || recoverPortal.isSuccess;
  const notFound = !pending && isGuestBookingNotFound(openSession.error);
  const sessionError = recoverPortal.isError && !isGuestBookingNotFound(recoverPortal.error)
    ? recoverPortal.error
    : openSession.isError && !notFound ? openSession.error : null;

  return { session, closeSession, submit, pending, notFound, sessionError, failureMessage };
}
