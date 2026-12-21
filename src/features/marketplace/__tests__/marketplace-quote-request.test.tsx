import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { InterventionFacts } from '@/features/service-requests/interventions/intervention-parts';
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
    expect(within(panel).getByRole('heading', { name: 'Richiedi un intervento' })).toBeInTheDocument();
    expect(within(panel).getByTestId('quote-request-supplier')).toHaveTextContent('Idraulica Bellagio Test');
    expect(within(panel).getByTestId('quote-request-property')).toHaveValue('p2');
    expect(within(panel).getByTestId('quote-request-category')).toHaveValue('plumbing');

    fireEvent.click(within(panel).getByTestId('quote-request-send'));
    expect(await within(panel).findByText('Descrivi cosa serve.')).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();

    fireEvent.change(within(panel).getByTestId('quote-request-notes'), { target: { value: 'Perdita sotto il lavello' } });
    fireEvent.click(within(panel).getByTestId('quote-request-send'));
    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledWith({
      propertyId: 'p2', supplierOrgId: 'sup-1', category: 'plumbing', notes: 'Perdita sotto il lavello', kind: 'Quote',
    }));
    const sent = await screen.findByTestId('quote-request-sent');
    expect(within(sent).getByRole('link', { name: "Vedi l'intervento" })).toHaveAttribute('href', '/app/short-rent/interventions/r1');
  });
});

describe('Interventions: the kind of the request', () => {
  const request = {
    id: 'r1', orgId: 'o1', propertyId: null, location: 'Via TEST', supplierOrgId: 'sup-1', category: 'plumbing', urgency: 'Normal',
    status: 'Pending', chargeToGuest: false, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  } as unknown as ServiceRequest;

  const renderFacts = (value: ServiceRequest) => render(<MemoryRouter><InterventionFacts request={value} /></MemoryRouter>);

  it('says a quote request is one', () => {
    renderFacts({ ...request, kind: 'Quote' });
    expect(screen.getByTestId('intervention-fact-kind')).toHaveTextContent('Richiesta di preventivo');
  });

  it('says nothing for a standard request', () => {
    renderFacts({ ...request, kind: 'Standard' });
    expect(screen.queryByTestId('intervention-fact-kind')).not.toBeInTheDocument();
  });
});
