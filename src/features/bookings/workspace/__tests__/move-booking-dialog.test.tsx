import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { Booking } from '@/types';
import { MoveBookingDialog } from '../move-booking-dialog';

const BOOKING = {
  id: 'b-1', propertyId: 'p1', propertyName: 'Studio Isola', propertyShortCode: 'SIS', checkInDate: '2026-12-19', checkOutDate: '2026-12-22',
  numberOfGuests: 2, status: 'Confirmed', source: 'Airbnb', origin: 'Portal', changeOptions: { canEdit: true, canCancel: true, channel: 'Airbnb' },
  guest: { firstName: 'Tom', lastName: 'Test', email: 'tom@example.com', phone: '', country: '' },
} as unknown as Booking;

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

function renderDialog() {
  return render(
    <MemoryRouter initialEntries={['/app/short-rent/bookings/calendar']}>
      <Routes>
        <Route path="*" element={<><MoveBookingDialog booking={BOOKING} open onOpenChange={() => undefined} /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('MoveBookingDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('keeps the nights when the arrival moves and opens the edit with the new dates', () => {
    renderDialog();
    const dialog = screen.getByTestId('move-booking-dialog');
    expect(dialog).toHaveTextContent('SIS Studio Isola');
    expect(dialog).toHaveTextContent('Portale Airbnb');
    fireEvent.change(screen.getByTestId('move-booking-check-in'), { target: { value: '2026-12-26' } });
    expect(screen.getByTestId('move-booking-check-out')).toHaveValue('2026-12-29');
    fireEvent.click(screen.getByTestId('move-booking-confirm'));
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/bookings/b-1/edit?checkIn=2026-12-26&checkOut=2026-12-29');
  });

  it('does not move to a departure before the arrival', () => {
    renderDialog();
    fireEvent.change(screen.getByTestId('move-booking-check-out'), { target: { value: '2026-12-18' } });
    expect(screen.getByTestId('move-booking-confirm')).toBeDisabled();
  });
});
