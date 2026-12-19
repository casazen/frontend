import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { propertyPreparationApi, type PreparationRow } from '@/api/property-activation.api';
import i18n from '@/i18n/config';
import { PreparationSelectionForm } from '../preparation-selection';

vi.mock('@/api/property-activation.api', () => ({ propertyPreparationApi: { options: vi.fn(), reconcile: vi.fn(), selectRoom: vi.fn() } }));

const base: PreparationRow = {
  id: 'item', batchId: 'batch', orgId: 'agency', propertyId: 'property', propertyName: 'Sample apartment',
  status: 'ReconcileCreation', accommodationId: null, errorCode: 'octorate_preparation_candidate_found',
  updatedAt: '2026-12-03T07:30:00Z', supplierReference: null,
};

function renderSelection(row: PreparationRow) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
    <PreparationSelectionForm row={row} />
  </QueryClientProvider></I18nextProvider>);
}

describe('PreparationSelectionForm', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('shows matching properties with their address and requires an explicit choice before confirming', async () => {
    vi.mocked(propertyPreparationApi.options).mockResolvedValue({
      address: 'Strada 1', city: 'Roma', items: [
        { id: '123', name: 'One', address: 'Strada 1', city: 'Roma' },
        { id: '456', name: 'Two', address: 'Strada 1', city: 'Roma' },
      ],
    });
    renderSelection(base);
    expect(propertyPreparationApi.options).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Verifica le strutture corrispondenti' }));
    const option = await screen.findByRole('radio', { name: /Two.*Strada 1.*Roma.*456/ });
    const confirm = screen.getByRole('button', { name: 'Conferma la struttura' });
    expect(confirm).toBeDisabled();
    fireEvent.click(option);
    fireEvent.click(confirm);
    await waitFor(() => expect(propertyPreparationApi.reconcile).toHaveBeenCalledWith('batch', 'item', '456'));
  });

  it('offers only returned rooms for a known accommodation and never asks for its ID', async () => {
    vi.mocked(propertyPreparationApi.options).mockResolvedValue({
      address: 'Strada 1', city: 'Roma', items: [{ id: 'room', name: 'West', address: null, city: null }],
    });
    renderSelection({ ...base, status: 'NeedsReview', accommodationId: 'known', errorCode: 'octorate_preparation_product_required' });
    fireEvent.click(screen.getByRole('button', { name: 'Scegli la camera nel channel manager' }));
    fireEvent.click(await screen.findByRole('radio', { name: /West/ }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Usa un altro ID/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma la camera' }));
    await waitFor(() => expect(propertyPreparationApi.selectRoom).toHaveBeenCalledWith('batch', 'item', 'room'));
    expect(propertyPreparationApi.reconcile).not.toHaveBeenCalled();
  });
});
