import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import { TodayCard } from '../components/today-card';
import { buildTodayRows, organizeDay } from '../lib/home-model';

const stay: DashboardTodayStay = {
  bookingId: 'b1', guestName: 'Sofia Mare', propertyId: 'p1', propertyName: 'Casa Blu',
  checkInDate: '2026-11-18', checkOutDate: '2026-11-21', numberOfGuests: 2, status: 'Confirmed',
  checkIn: { state: 'InProgress', dataComplete: false }, cleaning: null,
};

function dayWith(stays: DashboardTodayStay[], count = stays.length): DashboardToday {
  return {
    today: '2026-11-18', arrivals: { count, items: stays },
    departures: { count: 0, items: [] }, services: { count: 0, items: [] },
    approvals: { count: 0, items: [] }, todo: { count: 0, items: [] },
  };
}

function Card({ today }: { today: DashboardToday }) {
  const { search } = useLocation();
  const propertyId = new URLSearchParams(search).get('propertyId') ?? '';
  const rows = buildTodayRows(today, { propertyId, canWrite: false }, { t: i18n.getFixedT('it'), locale: 'it' });
  return <TodayCard rows={rows} today={today} propertyId={propertyId} />;
}

function show(today: DashboardToday, query: string) {
  render(<MemoryRouter initialEntries={[`/app/short-rent?${query}`]}><Card today={today} /></MemoryRouter>);
}

describe('today’s arrivals', () => {
  beforeEach(() => i18n.changeLanguage('it').then(() => undefined));
  afterEach(cleanup);

  it('opens the selected property’s arrival on the booking check-in tab for read-only roles', () => {
    show(dayWith([stay, { ...stay, propertyId: 'p2', bookingId: 'b2' }]), 'today=arrivals&propertyId=p1');
    expect(screen.getByRole('button', { name: 'Arrivi 1' })).toHaveAttribute('aria-pressed', 'true');
    const row = screen.getByTestId('home-row');
    const link = within(row).getByRole('link', { name: /Sofia Mare.*Casa Blu.*18 nov.*21 nov.*Check-in online in corso.*Vedi check-in/ });
    expect(link).toHaveAttribute('href', '/app/short-rent/bookings/b1?tab=guest');
    expect(within(row).queryByRole('button')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Partenze 0' }));
    expect(screen.getByRole('status')).toHaveTextContent('Nessuna partenza oggi');
    expect(screen.getByRole('link', { name: 'Apri il calendario' })).toHaveAttribute('href', '/app/short-rent/bookings/calendar?view=timeline&from=2026-11-18&propertyId=p1');
  });

  it('distinguishes incomplete guest data, expired links and an unknown session', () => {
    const today = dayWith([
      { ...stay, checkIn: { state: 'Completed', dataComplete: false } },
      { ...stay, bookingId: 'b2', checkIn: { state: 'Expired', dataComplete: false } },
      { ...stay, bookingId: 'b3', checkIn: null },
      { ...stay, bookingId: 'b4', checkIn: { state: 'NotSent', dataComplete: true } },
    ]);
    show(today, 'today=arrivals');
    for (const text of ['Modulo inviato · dati ospiti incompleti', 'Link di check-in scaduto', 'Stato del check-in non disponibile', 'Dati del check-in completi']) {
      expect(screen.getByText(text)).toBeVisible();
    }
  });

  it('links to the full date and property filter when a capped server response omits local arrivals', () => {
    show(dayWith([stay], 8), 'today=arrivals&propertyId=p2');
    expect(screen.queryByText(/^Nessun arrivo/)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('La Home mostra solo una parte');
    expect(screen.getByRole('link', { name: 'Vedi le prenotazioni' })).toHaveAttribute('href', '/app/short-rent/bookings?chip=all&f_arrival=2026-11-18..2026-11-18&f_property=p2');
  });
});

describe('arrival priorities', () => {
  const task = { id: 't1', bookingId: 'b1', taskType: 'CompleteGuestCheckIn', title: 'Check-in', to: '/app/short-rent/bookings/b1?tab=guest&focus=arrival' };
  const rows = buildTodayRows(dayWith([stay]), { propertyId: '', canWrite: false }, { t: i18n.getFixedT('it'), locale: 'it' });
  afterEach(cleanup);

  it('merges the matching task and links directly to the guest actions', async () => {
    await i18n.changeLanguage('it');
    const day = organizeDay(rows, [task], 'arrivals');
    expect(day.tasks).toEqual([]);
    render(<MemoryRouter><TodayCard rows={day.rows} today={dayWith([stay])} propertyId="" /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /Apri check-in.*Sofia Mare/ })).toHaveAttribute('href', task.to);
    expect(screen.getByText('Check-in da completare')).toBeVisible();
  });

  it('keeps other tasks and restores the pending check-in when arrivals are hidden', () => {
    const others = [{ ...task, id: 't2', bookingId: 'b2' }, { ...task, id: 't3', taskType: 'IdentityVerification' }];
    expect(organizeDay(rows, [task, ...others], null).tasks).toEqual(others);
    expect(organizeDay(rows, [task], 'departures').tasks).toEqual([task]);
    expect(organizeDay([], [task], null).tasks).toEqual([task]);
    expect(organizeDay([{ ...rows[0], done: true }], [task], null).tasks).toEqual([task]);
  });

  it('sorts known times before untimed departures and arrivals, also in filtered views', () => {
    const timed = ['12', '09'].map(hour => ({ ...rows[0], kind: 'cleaning' as const, id: hour, startTime: `2026-11-18T${hour}:00:00Z` }));
    const source = [...rows, { ...rows[0], kind: 'departures' as const, id: 'out' }, ...timed];
    expect(organizeDay(source, [], null).rows.map(row => row.id)).toEqual(['09', '12', 'out', rows[0].id]);
    expect(organizeDay(source, [task], 'cleaning').rows[0].id).toBe('09');
    expect(organizeDay(source, [task], null).rows[0].id).toBe(rows[0].id);
  });

  it('puts urgent arrivals first without changing the source list', () => {
    const urgent = { ...task, id: 't2', bookingId: 'b2', note: { tone: 'danger' as const, text: 'Urgent' } };
    const source = [...rows, { ...rows[0], id: 'a2', bookingId: 'b2' }];
    expect(organizeDay(source, [task, urgent], null).rows[0].bookingId).toBe('b2');
    expect(source[0].bookingId).toBe('b1');
  });
});

it('only reports a live applicable cleaning routine and prefers the actual order', () => {
  const routine = {
    id: 'r', name: 'Cleaning', orgId: 'o', eventType: 'CheckoutOccurred' as const, eventConfig: '{}',
    conditionJson: JSON.stringify({ groups: [{ operator: 'AND', rules: [{ fieldId: 'propertyId', operator: 'in', value: ['p1'] }] }] }),
    actionsJson: '[{"type":"CreateCleaningRequest"}]', active: true, testMode: false,
  };
  const departure = (routines: typeof routine[], item = stay) => buildTodayRows(
    { ...dayWith([]), departures: { count: 1, items: [item] } },
    { propertyId: '', canWrite: true, routines }, { t: i18n.getFixedT('it'), locale: 'it' },
  )[0];
  expect(departure([routine]).note?.text).toBe('Routine pulizie attiva');
  expect(departure([routine], { ...stay, propertyId: 'p2' }).note).toBeUndefined();
  expect(departure([]).note).toBeUndefined();
  expect(departure([{ ...routine, active: false }]).note).toBeUndefined();
  expect(departure([{ ...routine, testMode: true }]).note).toBeUndefined();
  const conditional = { ...routine, conditionJson: JSON.stringify({ groups: [{ operator: 'AND', rules: [
    { fieldId: 'guestCount', operator: 'equals', value: 2 },
    { fieldId: 'stayDuration', operator: 'greaterThan', value: 2 },
  ] }] }) };
  expect(departure([conditional]).note?.text).toBe('Routine pulizie attiva');
  expect(departure([conditional], { ...stay, numberOfGuests: 1 }).note).toBeUndefined();
  expect(departure([conditional], { ...stay, checkOutDate: '2026-11-19' }).note).toBeUndefined();
  expect(departure([{ ...routine, conditionJson: JSON.stringify({ groups: [{ operator: 'AND', rules: [
    { fieldId: 'channel', operator: 'notIn', value: ['Manual'] },
  ] }] }) }]).note).toBeUndefined();
  expect(departure([routine], { ...stay, cleaning: { serviceRequestId: 'c', status: 'PresoInCarico' } }).note?.text).toContain('Preso in carico');
});
