export const VERIFICATIONS_PATH = '/app/short-rent/verifications';

export function verificationPath(bookingId: string): string {
  return `${VERIFICATIONS_PATH}?booking=${encodeURIComponent(bookingId)}`;
}

export function arrivalActionsPath(bookingId: string): string {
  return `/app/short-rent/bookings/${encodeURIComponent(bookingId)}?tab=guest&focus=arrival`;
}
