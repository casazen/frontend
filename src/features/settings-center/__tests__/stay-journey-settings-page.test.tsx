import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { StayJourneySettings } from '@/types/stay-journey.types';
import { StayJourneySettingsPage } from '../pages/stay-journey-settings-page';

const settings: StayJourneySettings = {
  blockedThresholdHours: 48,
  allowedThresholds: [24, 48, 72],
  steps: [
    { key: 'payment', enabled: true, optional: true, module: null, available: true },
    { key: 'checkin', enabled: true, optional: false, module: null, available: true },
    { key: 'alloggiati', enabled: true, optional: false, module: 'compliance', available: true },
    { key: 'cleaning', enabled: true, optional: true, module: 'operations', available: false },
  ],
  guestReminders: { sevenDaysBefore: true, twoDaysBefore: true, arrivalDayAt10: false },
  updatedAt: '2026-12-12T09:00:00Z',
  updatedBy: { userId: 'auth0|marta', displayName: 'Marta R.' },
};
const mutateAsync = vi.fn().mockResolvedValue(settings);

vi.mock('@/queries/use-stay-journey', () => ({
  useStayJourneySettings: () => ({ isLoading: false, isError: false, data: settings }),
  useSaveStayJourneySettings: () => ({ mutateAsync, isPending: false }),
}));

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('StayJourneySettingsPage', () => {
  it('shows the steps as a table with when, who acts and what they depend on', () => {
    render(<MemoryRouter><StayJourneySettingsPage /></MemoryRouter>);
    const table = within(screen.getByTestId('journey-steps'));
    expect(table.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Tappa', 'Quando', 'Chi agisce', 'Dipende da', 'Attiva']);
    expect(table.getByRole('row', { name: /Check-in online/ })).toHaveTextContent('Entro 48 ore dall\'arrivo');
    expect(table.getByRole('row', { name: /Alloggiati/ })).toHaveTextContent('In Ticino diventa «Notifica cantonale»');
    expect(table.queryByText('Pulizie')).not.toBeInTheDocument();
  });

  it('recommends 48 hours, keeps the changes until Salva and says when the last change was made', () => {
    render(<MemoryRouter><StayJourneySettingsPage /></MemoryRouter>);
    expect(screen.getByLabelText('48 ore dall\'arrivo (consigliato)')).toBeChecked();
    expect(screen.getByTestId('sheet-last-change')).toHaveTextContent('Ultima modifica: Marta R., 12/12/2026');
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('72 ore dall\'arrivo'));
    expect(screen.getByRole('row', { name: /Check-in online/ })).toHaveTextContent('Entro 72 ore');
    fireEvent.click(screen.getByTestId('sheet-save'));
    expect(mutateAsync).toHaveBeenCalledWith({ blockedThresholdHours: 72, disabledSteps: [], guestReminders: settings.guestReminders });
  });

  it('puts back the saved values with Annulla', () => {
    render(<MemoryRouter><StayJourneySettingsPage /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('24 ore dall\'arrivo'));
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Modifiche non salvate');
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.getByLabelText('48 ore dall\'arrivo (consigliato)')).toBeChecked();
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
  });

  it('links the message texts and the personal notifications', () => {
    render(<MemoryRouter><StayJourneySettingsPage /></MemoryRouter>);
    const links = within(screen.getByTestId('journey-reminders-links'));
    expect(links.getByRole('link', { name: 'Routine AI' })).toHaveAttribute('href', '/app/settings/operations/routines');
    expect(links.getByRole('link', { name: 'Personali › Notifiche' })).toHaveAttribute('href', '/app/settings/me/notifications');
  });
});
