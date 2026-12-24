import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/config';
import { AppShellContext } from '@/components/layout/app-shell-context';
import { PHONE_TITLE_BAR_ID } from '@/components/layout/use-phone-title-bar';
import { stubViewportWidth } from '@/test/viewport';
import type { Booking } from '@/types';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { BookingWorkspaceHeader } from '../booking-workspace-header';

const booking = {
  id: 'b1', propertyId: 'p1', propertyName: 'Villa Ulivo', status: 'Confirmed', numberOfGuests: 2,
  checkInDate: '2026-12-18T00:00:00Z', checkOutDate: '2026-12-21T00:00:00Z',
} as unknown as Booking;

function renderHeader() {
  render(
    <MemoryRouter initialEntries={['/app/short-rent/bookings/b1']}>
      <AppShellContext.Provider value={{ contextKey: 'short-rent' } as never}>
        <div id={PHONE_TITLE_BAR_ID} data-testid="bar" />
        <WorkspaceContext.Provider value={{ hasPermission: () => true } as unknown as WorkspaceContextValue}>
        <BookingWorkspaceHeader booking={booking} guestName="Greta Lindqvist" messagesTo="/m" onRecordPayment={vi.fn()} menu={[{ label: 'Annulla prenotazione', onClick: vi.fn(), danger: true }]} writing />
        </WorkspaceContext.Provider>
      </AppShellContext.Provider>
    </MemoryRouter>,
  );
  return within(screen.getByTestId('bar'));
}

describe('the record of a booking on a phone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has the name, the way back and every other action in the top bar', () => {
    stubViewportWidth(390);
    const bar = renderHeader();
    expect(bar.getByRole('heading', { level: 1, name: 'Greta Lindqvist' })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(bar.getByRole('link')).toHaveAttribute('href', '/app/short-rent/bookings');
    fireEvent.click(bar.getByTestId('booking-workspace-bar-more'));
    expect(screen.getByRole('button', { name: 'Registra incasso' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Annulla prenotazione' })).toBeInTheDocument();
  });

  it('keeps the name in the page on a computer', () => {
    stubViewportWidth(1440);
    expect(renderHeader().queryByRole('heading')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Greta Lindqvist' })).toBeVisible();
  });
});
