import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import { propertiesApi } from '@/api/properties.api';
import type { BookingMoveOptions } from '@/types/booking-workspace.types';
import type { Property } from '@/types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { stubViewportWidth } from '@/test/viewport';
import { MoveToUnitDialog } from '../move-to-unit-dialog';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/booking-workspace.api', () => ({ bookingWorkspaceApi: { moveTargets: vi.fn(), move: vi.fn() } }));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));

const STAY = { bookingId: 'b-1', guestName: 'Tom Test', checkIn: '2026-12-19', checkOut: '2026-12-22', fromPropertyId: 'p-sis' };
const UNITS = [
  { id: 'p-sis', name: 'Studio Isola', shortCode: 'SIS' },
  { id: 'p-msa', name: 'Mansarda Sarpi', shortCode: 'MSA' },
  { id: 'p-lag', name: 'Casa Lago', shortCode: 'LAG' },
] as Property[];

function options(overrides: Partial<BookingMoveOptions> = {}): BookingMoveOptions {
  return {
    bookingId: 'b-1', propertyId: 'p-sis', movable: true, refusal: null,
    targets: [
      { propertyId: 'p-msa', name: 'Mansarda Sarpi', available: true, refusal: null },
      { propertyId: 'p-lag', name: 'Casa Lago', available: false, refusal: null },
    ],
    ...overrides,
  };
}

function problem(status: number, code: string) {
  return new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined,
    { status, data: { code }, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } });
}

function renderDialog(targetId: string | null = null, onOpenChange = vi.fn(), plannerCompact = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, plannerCompact }, isLoading: false }}>
        <MemoryRouter><MoveToUnitDialog stay={STAY} targetId={targetId} open onOpenChange={onOpenChange} /></MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
  return onOpenChange;
}

describe('MoveToUnitDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(propertiesApi.getAll).mockResolvedValue(UNITS);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists the units, says which are taken and moves to the chosen one', async () => {
    vi.mocked(bookingWorkspaceApi.moveTargets).mockResolvedValue(options());
    vi.mocked(bookingWorkspaceApi.move).mockResolvedValue({ bookingId: 'b-1', fromPropertyId: 'p-sis', toPropertyId: 'p-msa', movedAt: '2026-12-19T10:00:00Z', openServiceRequests: 2 });
    const onOpenChange = renderDialog();
    expect(await screen.findByTestId('move-unit-targets')).toHaveTextContent('LAG Casa LagoOccupata in queste date');
    expect(screen.getByTestId('move-unit-target-p-lag')).toBeDisabled();
    expect(screen.getByTestId('move-unit-confirm')).toBeDisabled();
    fireEvent.click(screen.getByTestId('move-unit-target-p-msa'));
    expect(screen.getByTestId('move-unit-summary')).toHaveTextContent('Da SIS Studio Isola a MSA Mansarda Sarpi. Stesse date e stesso prezzo.');
    fireEvent.click(screen.getByTestId('move-unit-confirm'));
    await waitFor(() => expect(bookingWorkspaceApi.move).toHaveBeenCalledWith('b-1', 'p-msa'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.success).toHaveBeenCalledWith('Prenotazione spostata in MSA Mansarda Sarpi.',
      { description: '2 interventi aperti restano su SIS Studio Isola: spostali o annullali da Interventi.' });
  });

  it('opens as a sheet with the two units and the same dates on the phone of the planner', async () => {
    stubViewportWidth(390);
    vi.mocked(bookingWorkspaceApi.moveTargets).mockResolvedValue(options());
    vi.mocked(bookingWorkspaceApi.move).mockResolvedValue({ bookingId: 'b-1', fromPropertyId: 'p-sis', toPropertyId: 'p-msa', movedAt: '2026-12-19T10:00:00Z', openServiceRequests: 0 });
    renderDialog(null, vi.fn(), true);
    const select = await screen.findByLabelText('A');
    await waitFor(() => expect(screen.getByLabelText('Da')).toHaveDisplayValue('SIS Studio Isola'));
    expect(screen.getByRole('option', { name: 'MSA Mansarda Sarpi · libera nelle stesse date' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'LAG Casa Lago · Occupata in queste date' })).toBeDisabled();
    expect(screen.getByLabelText('Arrivo')).toHaveValue('19/12/2026');
    expect(screen.getByTestId('move-unit-change-dates')).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'p-msa' } });
    expect(screen.getByTestId('move-unit-summary')).toHaveTextContent('Da SIS Studio Isola a MSA Mansarda Sarpi.');
    fireEvent.click(screen.getByTestId('move-unit-confirm'));
    await waitFor(() => expect(bookingWorkspaceApi.move).toHaveBeenCalledWith('b-1', 'p-msa'));
  });

  it('opens on the confirmation of the unit a bar was dropped on', async () => {
    vi.mocked(bookingWorkspaceApi.moveTargets).mockResolvedValue(options());
    renderDialog('p-msa');
    expect(await screen.findByTestId('move-unit-confirm')).toHaveTextContent('Sposta in MSA');
    expect(screen.getByTestId('move-unit-confirm')).toBeEnabled();
  });

  it('explains that a channel booking moves on the channel', async () => {
    vi.mocked(bookingWorkspaceApi.moveTargets).mockResolvedValue(options({ movable: false, refusal: 'booking_move_on_channel' }));
    renderDialog();
    expect(await screen.findByTestId('move-unit-refusal')).toHaveTextContent(
      "Le prenotazioni dei canali (Airbnb, Booking…) e quelle già inviate ad Alloggiati non si spostano qui: cambia l'unità sul canale, la modifica arriva tramite il tuo channel manager.");
    expect(screen.queryByTestId('move-unit-confirm')).not.toBeInTheDocument();
  });

  it('shows the refusal of the server when the dates were taken meanwhile', async () => {
    vi.mocked(bookingWorkspaceApi.moveTargets).mockResolvedValue(options());
    vi.mocked(bookingWorkspaceApi.move).mockRejectedValue(problem(409, 'booking_dates_unavailable'));
    renderDialog('p-msa');
    fireEvent.click(await screen.findByTestId('move-unit-confirm'));
    expect(await screen.findByTestId('move-unit-error')).toHaveTextContent('Le date scelte non sono disponibili');
  });

  it.each([
    'booking_not_found', 'property_not_found', 'booking_dates_unavailable', 'booking_move_not_movable', 'booking_move_on_channel',
    'booking_move_already_reported', 'booking_move_same_property', 'booking_move_target_inactive', 'booking_move_currency_mismatch',
    'booking_move_capacity_exceeded',
  ])('has words for %s in Italian and English', async (code) => {
    const { translateErrorCode } = await import('@/lib/api-errors');
    expect(translateErrorCode(code, i18n.getFixedT('it'))).toBeTruthy();
    expect(translateErrorCode(code, i18n.getFixedT('en'))).toBeTruthy();
  });
});
