import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { PHONE_QUERY } from '@/hooks/use-media-query';
import type { SupplierPicker } from '@/types/service-request';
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
  it('shows only the sheet with the flag off', () => {
    renderGrid(false);
    const card = screen.getByTestId('marketplace-supplier-sup-1');
    expect(within(card).getByRole('button', { name: 'Vedi la scheda' })).toBeInTheDocument();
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

  it('keeps the answers when the request is not sent, and «Riprova» sends it again', async () => {
    createServiceRequest.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ id: 'r1', kind: 'Quote' });
    renderGrid(true, '/app/short-rent/marketplace?propertyId=p2');
    fireEvent.click(screen.getByTestId('marketplace-request-quote'));
    const panel = await screen.findByTestId('quote-request-form');
    fireEvent.change(within(panel).getByTestId('quote-request-notes'), { target: { value: 'Perdita sotto il lavello' } });
    fireEvent.click(within(panel).getByTestId('quote-request-send'));

    expect(await within(panel).findByRole('alert')).toHaveTextContent('Impossibile inviare la richiesta.');
    expect(within(panel).getByTestId('quote-request-notes')).toHaveValue('Perdita sotto il lavello');
    fireEvent.click(within(panel).getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByTestId('quote-request-sent')).toBeInTheDocument();
    expect(createServiceRequest).toHaveBeenCalledTimes(2);
  });

  it('says on a phone that the request was sent, with the name of the supplier who answers', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...original(query), matches: query === PHONE_QUERY })) as typeof window.matchMedia;
    try {
      createServiceRequest.mockResolvedValue({ id: 'r1', kind: 'Quote' });
      renderGrid(true, '/app/short-rent/marketplace?propertyId=p2');
      fireEvent.click(screen.getByTestId('marketplace-request-quote'));
      fireEvent.change(await screen.findByTestId('quote-request-notes'), { target: { value: 'Perdita sotto il lavello' } });
      fireEvent.click(screen.getByTestId('quote-request-send'));

      const sent = await screen.findByTestId('quote-request-sent');
      expect(within(sent).getByRole('status')).toHaveTextContent('Richiesta inviataQuando Idraulica Bellagio Test risponde, trovi il preventivo in Interventi.');
    } finally {
      window.matchMedia = original;
    }
  });
});
