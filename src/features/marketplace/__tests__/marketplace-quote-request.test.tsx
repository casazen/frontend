import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { SupplierGrid } from '../components/supplier-grid';

const createServiceRequest = vi.hoisted(() => vi.fn());
vi.mock('@/api/service-requests.api', async (original) => ({
  ...(await original<typeof import('@/api/service-requests.api')>()),
  createServiceRequest,
}));
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Ulivo TEST' }, { id: 'p2', name: 'Casa Lago TEST' }] }),
}));

const supplier: SupplierPicker = {
  orgId: 'sup-1', legalName: 'Idraulica Bellagio Test', phone: '', email: '', categories: ['plumbing'], comuni: ['Bellagio'], photoUrls: [],
};

function renderGrid(marketplaceQuoteRequest: boolean, path = '/app/short-rent/marketplace') {
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, marketplaceQuoteRequest }, isLoading: false }}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <SupplierGrid suppliers={[supplier]} />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  createServiceRequest.mockReset();
});
afterEach(cleanup);

describe('Marketplace: «Richiedi un preventivo»', () => {
  it('keeps the card as one button with the flag off', () => {
    renderGrid(false);
    const card = screen.getByTestId('marketplace-supplier-sup-1');
    expect(card).toHaveAttribute('role', 'button');
    expect(screen.queryByTestId('marketplace-request-quote')).not.toBeInTheDocument();
  });

  it('opens «Richiedi un intervento» filled in with the supplier and sends a quote request without a service', async () => {
    createServiceRequest.mockResolvedValue({ id: 'r1', kind: 'Quote' });
    renderGrid(true, '/app/short-rent/marketplace?propertyId=p2');
    const card = screen.getByTestId('marketplace-supplier-sup-1');
    expect(card).not.toHaveAttribute('role');
    expect(within(card).getByRole('button', { name: 'Vedi la scheda' })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Richiedi un preventivo' }));

    const panel = await screen.findByTestId('quote-request-form');
    expect(panel).toHaveTextContent('Richiedi un preventivo');
    expect(within(panel).getByTestId('quote-request-supplier')).toHaveTextContent('Idraulica Bellagio Test');
    expect(within(panel).getByTestId('quote-request-property')).toHaveValue('p2');
    expect(within(panel).queryByTestId('quote-request-category')).not.toBeInTheDocument();

    fireEvent.click(within(panel).getByTestId('quote-request-send'));
    expect(await within(panel).findByText('Scrivi che lavoro serve.')).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();

    fireEvent.change(within(panel).getByTestId('quote-request-notes'), { target: { value: 'Perdita sotto il lavello' } });
    fireEvent.change(within(panel).getByTestId('quote-request-from'), { target: { value: '2099-12-21' } });
    fireEvent.change(within(panel).getByTestId('quote-request-to'), { target: { value: '2099-12-23' } });
    fireEvent.click(within(panel).getByTestId('quote-request-send'));
    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledWith({
      propertyId: 'p2', supplierOrgId: 'sup-1', category: 'plumbing', notes: 'Perdita sotto il lavello\n\nDate preferite: dal lun 21 dic al mer 23 dic.', kind: 'Quote',
    }));
    const sent = await screen.findByTestId('quote-request-sent');
    expect(within(sent).getByRole('link', { name: 'Apri Interventi' })).toHaveAttribute('href', '/app/short-rent/interventions/r1');
  });
});
