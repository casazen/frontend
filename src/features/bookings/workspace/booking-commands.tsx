import { useEffect, useMemo, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import type { PageHeaderMenuAction, PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { useRegisterCommands } from '@/components/shared/command-palette/registry';
import type { CommandItem } from '@/components/shared/command-palette/types';
import type { Booking } from '@/types';

interface BookingCommandsProps {
  booking: Booking;
  guestName: string;
  actions: PageHeaderMenuItem[];
}

const isAction = (item: PageHeaderMenuItem): item is PageHeaderMenuAction => !('separator' in item) && !item.disabled && Boolean(item.to || item.onClick);

/** Ctrl K opened on a booking finds what the head of the booking offers, as long as the booking is on screen. */
export function BookingCommands({ booking, guestName, actions }: BookingCommandsProps) {
  const available = actions.filter(isAction);
  const latest = useRef(available);
  useEffect(() => {
    latest.current = available;
  });
  // The menu is rebuilt on every render: the source changes only when what it offers changes, and a choice runs the latest handler.
  const signature = available.map((action) => `${action.label}|${action.to ?? ''}`).join('\n');
  const subtitle = [guestName, booking.bookingCode].filter(Boolean).join(' · ');
  const keywords = useMemo(() => [guestName, booking.bookingCode].filter((word): word is string => Boolean(word)), [guestName, booking.bookingCode]);

  const source = useMemo(() => ({
    id: `booking:${booking.id}`,
    getItems: (): CommandItem[] => latest.current.map((action, index) => {
      const base = { id: `booking:${booking.id}:${index}`, kind: 'action' as const, area: 'short-rent' as const, label: action.label, subtitle, keywords, icon: action.icon ?? ChevronRight };
      return action.to ? { ...base, to: action.to } : { ...base, run: () => latest.current[index]?.onClick?.() };
    }),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands for the actions, which are read from the ref when the palette asks
  }), [booking.id, signature, subtitle, keywords]);

  useRegisterCommands(source);
  return null;
}
