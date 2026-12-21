// Keep legacy addresses valid. History is now part of the stay, and Alloggiati is part of the guest panel.
export const BOOKING_TABS = ['details', 'messages', 'guest', 'payment', 'history', 'portal', 'alloggiati'] as const;
export type BookingTab = (typeof BOOKING_TABS)[number];

export type BookingPanel = Exclude<BookingTab, 'alloggiati' | 'history'>;

/** The tab a `?tab=` opens: an old or unknown value opens the first one, `alloggiati` opens Documenti. */
export function bookingPanelOf(value: string | null): BookingPanel {
  if (value === 'alloggiati') return 'guest';
  return value === 'messages' || value === 'guest' || value === 'payment' || value === 'portal' ? value : 'details';
}
