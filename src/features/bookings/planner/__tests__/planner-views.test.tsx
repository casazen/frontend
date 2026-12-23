import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import { PlannerViews } from '../planner-views';

const property = (id: string, shortCode: string): HostCalendarProperty => ({
  id, name: `Casa ${shortCode}`, shortCode, city: 'Como', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0,
});

const CALENDAR: HostCalendarResponse = {
  timezone: 'Europe/Rome', utcOffsetMinutes: 120, today: '2026-09-12', from: '2026-09-01', to: '2026-09-30', propertiesTotal: 3,
  properties: [property('p1', 'LG1'), property('p2', 'CT1')],
  groups: [],
  items: [
    { type: 'Booking', id: 'b-1', propertyId: 'p1', from: '2026-09-12', to: '2026-09-14', status: 'Confirmed', guestName: 'Giulia Test', channel: 'Direct', expectedArrivalTime: '17:30' },
    { type: 'Booking', id: 'b-2', propertyId: 'p2', from: '2026-09-11', to: '2026-09-13', status: 'CheckedIn', guestName: 'Marco Prova', channel: 'Airbnb' },
    { type: 'Block', id: 'k-1', propertyId: 'p2', from: '2026-09-13', to: '2026-09-15', reason: 'Owner' },
    { type: 'Block', id: 'k-2', propertyId: 'p3', from: '2026-09-12', to: '2026-09-13', reason: 'Owner' },
  ],
};

const calls = vi.hoisted(() => ({ query: vi.fn(), open: vi.fn(() => true) }));
vi.mock('@/queries/use-host-calendar', () => ({
  useHostCalendar: (query: unknown) => {
    calls.query(query);
    return { data: CALENDAR, isError: false, error: null, refetch: vi.fn(), isPlaceholderData: false };
  },
}));
vi.mock('@/components/shared/detail-drawer/use-detail-drawer', () => ({ useDetailDrawer: () => ({ open: calls.open }) }));

function show(changes: Partial<Parameters<typeof PlannerViews>[0]> = {}) {
  const props: Parameters<typeof PlannerViews>[0] = {
    view: 'month', date: '2026-09-12', phone: false, selection: null, onClearSelection: vi.fn(), onOpenDay: vi.fn(), ...changes,
  };
  const { container } = render(<MemoryRouter><PlannerViews {...props} /></MemoryRouter>);
  return { props, day: (date: string) => within(container.querySelector<HTMLElement>(`[data-date="${date}"]`)!) };
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  calls.query.mockClear();
  calls.open.mockClear();
});
afterEach(cleanup);

describe('PlannerViews', () => {
  it('reads the month of every unit and names each stay with the code of its unit, on every night it takes', () => {
    const { day } = show();
    expect(calls.query).toHaveBeenLastCalledWith({ from: '2026-09-01', to: '2026-09-30' });
    expect(day('2026-09-12').getAllByTestId('planner-chip').map((chip) => chip.textContent)).toEqual(['Giulia Test · LG1', 'Marco Prova · CT1']);
    expect(day('2026-09-13').getAllByTestId('planner-chip').map((chip) => chip.textContent)).toEqual(['Giulia Test · LG1', 'Proprietario · CT1']);
    expect(day('2026-09-15').queryByTestId('planner-chip')).not.toBeInTheDocument();
    expect(screen.getByTestId('timeline-cut')).toHaveTextContent('Mostro 2 immobili su 3');
  });

  it('opens the panel of a stay and the day of a number', () => {
    const { day, props } = show();
    fireEvent.click(day('2026-09-12').getByText('Giulia Test · LG1'));
    expect(calls.open).toHaveBeenCalledWith('booking', 'b-1', expect.anything());
    fireEvent.click(day('2026-09-20').getByRole('button', { name: /20 settembre/ }));
    expect(props.onOpenDay).toHaveBeenCalledWith('2026-09-20');
  });

  it('lets the days be chosen only with one unit, with the keyboard too', () => {
    show();
    expect(document.querySelector('[data-day-cell]')).toBeNull();
    cleanup();
    const onPressDay = vi.fn();
    show({ property: { id: 'p1', name: 'Casa LG1' }, onPressDay });
    expect(calls.query).toHaveBeenLastCalledWith({ from: '2026-09-01', to: '2026-09-30', propertyId: 'p1' });
    const today = document.querySelector<HTMLElement>('[data-day-cell="2026-09-12"]')!;
    expect(today).toHaveAttribute('tabindex', '0');
    fireEvent.click(today);
    expect(onPressDay).toHaveBeenLastCalledWith('p1', '2026-09-12', false);
    fireEvent.keyDown(today, { key: 'ArrowRight', shiftKey: true });
    expect(onPressDay).toHaveBeenLastCalledWith('p1', '2026-09-13', true, '2026-09-12');
    expect(document.activeElement).toBe(document.querySelector('[data-day-cell="2026-09-13"]'));
  });

  it('puts an arrival with a known time on its hour in the week and in the day', () => {
    show({ view: 'week' });
    expect(within(screen.getByRole('row', { name: /^17:30/ })).getByTestId('planner-chip')).toHaveTextContent('Arrivo di Giulia Test · LG1');
    cleanup();
    show({ view: 'day' });
    const rows = screen.getAllByTestId('planner-agenda-row').map((row) => row.textContent);
    expect(rows[0]).toContain('Tutto il giorno');
    expect(rows.at(-1)).toContain('17:30Arrivo di Giulia Test · LG1 Casa LG1');
  });

  it('lists the days with something on a phone, with the arrivals of each', () => {
    const { day } = show({ phone: true });
    expect(day('2026-09-12').getByText('1 arrivo')).toBeInTheDocument();
    expect(day('2026-09-12').getByText('Giulia Test · LG1 · arrivo 17:30')).toBeInTheDocument();
    expect(document.querySelector('[data-date="2026-09-20"]')).toBeNull();
  });
});
