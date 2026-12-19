import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { DashboardToday, DashboardTodayService, DashboardTodayStay } from '@/types/dashboard.types';
import { TodayCard } from '../components/today-card';
import { buildTodayRows } from '../lib/home-model';

const departure: DashboardTodayStay = {
  bookingId: 'b1', guestName: 'Chiara Test', propertyId: 'p1', propertyName: 'Casa Blu',
  checkInDate: '2026-11-15', checkOutDate: '2026-11-18', numberOfGuests: 2, status: 'CheckedIn',
  checkIn: null, cleaning: { serviceRequestId: 's1', status: 'PresoInCarico' },
};

const cleaning: DashboardTodayService = {
  id: 's1', category: 'cleaning', serviceName: null, scheduledStart: '2026-11-18T09:00:00Z', scheduledEnd: '2026-11-18T11:00:00Z',
  status: 'PresoInCarico', supplierName: 'Pulizie Test', propertyId: 'p1', propertyName: 'Casa Blu', bookingId: 'b1',
};

function day(services: DashboardTodayService[]): DashboardToday {
  return {
    today: '2026-11-18', arrivals: { count: 0, items: [] },
    departures: { count: 1, items: [departure] }, services: { count: services.length, items: services },
    approvals: { count: 0, items: [] }, todo: { count: 0, items: [] },
  };
}

function show(today: DashboardToday, mergeStayCleaning: boolean) {
  const rows = buildTodayRows(today, { propertyId: '', canWrite: false, mergeStayCleaning }, { t: i18n.getFixedT('it'), locale: 'it' });
  render(<MemoryRouter><TodayCard rows={rows} today={today} propertyId="" /></MemoryRouter>);
}

describe('the cleaning of a stay in Oggi', () => {
  beforeEach(() => i18n.changeLanguage('it').then(() => undefined));
  afterEach(cleanup);

  it('shows the stay once, with the cleaning details on its row', () => {
    show(day([cleaning]), true);
    const rows = screen.getAllByTestId('home-row');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Chiara Test');
    expect(within(rows[0]).getByTestId('home-row-cleaning')).toHaveTextContent(/Pulizia: .*Pulizie Test · 10:00–12:00/);
  });

  it('keeps the stay under the cleaning filter and a cleaning without a stay as its own row', () => {
    show(day([cleaning, { ...cleaning, id: 's2', bookingId: null, propertyName: 'Casa Verde', propertyId: 'p2' }]), true);
    expect(screen.getAllByTestId('home-row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /^Pulizie 2/ }));
    const rows = screen.getAllByTestId('home-row');
    expect(rows).toHaveLength(2);
    expect(rows.some(row => row.textContent?.includes('Chiara Test'))).toBe(true);
  });

  it('lists the cleaning as its own row without the merge', () => {
    show(day([cleaning]), false);
    expect(screen.getAllByTestId('home-row')).toHaveLength(2);
    expect(screen.queryByTestId('home-row-cleaning')).toBeNull();
  });
});
