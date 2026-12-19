import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { Pencil } from 'lucide-react';
import { useRegisteredCommandSources } from '@/components/shared/command-palette/registry';
import type { CommandContext, CommandItem } from '@/components/shared/command-palette/types';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import type { Booking } from '@/types';
import { BookingCommands } from '../workspace/booking-commands';

const BOOKING = { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', bookingCode: 'TEST-24140' } as Booking;

const seen = { items: [] as CommandItem[] };

function Probe() {
  const sources = useRegisteredCommandSources();
  useEffect(() => {
    seen.items = sources.flatMap((source) => source.getItems({} as CommandContext));
  }, [sources]);
  return null;
}

function renderCommands(actions: PageHeaderMenuItem[]) {
  return render(
    <>
      <BookingCommands booking={BOOKING} guestName="Sofia Bianchi" actions={actions} />
      <Probe />
    </>,
  );
}

afterEach(() => {
  cleanup();
  seen.items = [];
});

describe('BookingCommands: Ctrl K on a booking finds its actions', () => {
  it('commands_AreTheActionsOfTheHead_WithTheBookingAsSubtitle', () => {
    const move = vi.fn();
    renderCommands([
      { label: 'Riepilogo PDF', onClick: vi.fn(), disabled: true },
      { label: 'Modifica prenotazione', icon: Pencil, to: '/app/short-rent/bookings/b/edit' },
      { separator: true },
      { label: 'Sposta', onClick: move },
    ]);

    expect(seen.items.map((item) => item.label)).toEqual(['Modifica prenotazione', 'Sposta']);
    expect(seen.items.every((item) => item.kind === 'action' && item.subtitle === 'Sofia Bianchi · TEST-24140')).toBe(true);
    expect(seen.items[0].to).toBe('/app/short-rent/bookings/b/edit');
    act(() => seen.items[1].run?.());
    expect(move).toHaveBeenCalledOnce();
  });

  it('commands_LeaveThePaletteWhenTheBookingIsClosed', () => {
    const view = renderCommands([{ label: 'Sposta', onClick: vi.fn() }]);
    expect(seen.items).toHaveLength(1);

    view.unmount();
    render(<Probe />);

    expect(seen.items).toHaveLength(0);
  });
});
