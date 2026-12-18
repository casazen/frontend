import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { StayExtras } from '../stay-extras';
import { cartDeadline, cartLines, cartTotal, hostCard } from '../stay-extras-model';
import type { HostExtraOrder } from '../guest-host-extra-model';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const stay = { propertyName: 'Villa Glicine', checkIn: '2099-12-20', checkOut: '2099-12-23', city: 'Varenna' };
const offers = [
  { id: 'breakfast', name: 'Colazione', description: '', unitPrice: 12, currency: 'EUR', byQuantity: true, requiresApproval: false },
  { id: 'linen', name: 'Cambio biancheria', description: '', unitPrice: 15, currency: 'EUR', byQuantity: false, requiresApproval: false },
  { id: 'late', name: 'Late check-out', description: '', unitPrice: 30, currency: 'EUR', byQuantity: false, requiresApproval: true },
];
const breakfast: HostExtraOrder = { id: 'o-breakfast', extraId: 'breakfast', inCart: true, name: 'Colazione', quantity: 2, amount: 24, currency: 'EUR', status: 'ReadyToPay' };
const late: HostExtraOrder = {
  id: 'o-late', extraId: 'late', inCart: true, name: 'Late check-out', quantity: 1, amount: 30, currency: 'EUR', status: 'ReadyToPay',
  paymentDueAt: '2099-12-20T09:25:00Z',
};

function mockApi(orders: HostExtraOrder[]) {
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url.endsWith('/supplier-orders')) return { environment: 'stripe-sandbox', offers: [], orders: [] };
    return { offers, orders };
  });
}

function renderExtras(entry = '/', guestExtrasCart = true) {
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestExtrasCart }, isLoading: false }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[entry]}>
          <StayExtras path={path} language="it" stay={stay} hostName="Villa Glicine" backHref="/" chatHref="/?page=chat" supplierServices={false} />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

describe('cart model', () => {
  it('cartLines_ApprovedFirstAndOnlyInstantChangeQuantity', () => {
    const cards = offers.map(hostCard);
    const lines = cartLines([breakfast, late, { ...breakfast, id: 'paid', inCart: false, status: 'Paid' }], cards, () => false);

    expect(lines.map((line) => [line.order.id, line.approved, line.byQuantity])).toEqual([['o-late', true, false], ['o-breakfast', false, true]]);
    expect(cartTotal(lines)).toBe(54);
    expect(cartDeadline(lines)).toBe('2099-12-20T09:25:00Z');
  });

  it('cartLines_SubmittedOrder_LeavesTheCart', () => {
    expect(cartLines([breakfast, late], offers.map(hostCard), (id) => id === 'o-late').map((line) => line.order.id)).toEqual(['o-breakfast']);
  });
});

describe('StayExtras with the cart', () => {
  afterEach(() => vi.clearAllMocks());

  it('Add_ReservesTheExtraWithoutStartingAPayment', async () => {
    mockApi([]);
    vi.mocked(ApiClient.post).mockResolvedValue({ ...breakfast, id: 'o-linen', extraId: 'linen', quantity: 1, amount: 15 });
    renderExtras();

    fireEvent.click(within(await screen.findByTestId('guest-extra-offer-linen')).getByRole('button', { name: 'Aggiungi · Cambio biancheria' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extras/linen/orders`, expect.objectContaining({ quantity: 1 }), { public: true }));
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
  });

  it('CartBar_OpensTheCartAndPaysEveryExtraWithOnePayment', async () => {
    mockApi([breakfast, late]);
    vi.mocked(ApiClient.post).mockResolvedValue({ clientSecret: 'pi_secret', publishableKey: 'pk_test', stripeAccountId: 'acct_host' });
    renderExtras();

    const bar = await screen.findByTestId('guest-cart-bar');
    expect(bar).toHaveTextContent('Carrello · 2 extra');
    expect(bar).toHaveTextContent('54,00');
    expect(screen.queryByTestId('guest-extra-pay-banner')).not.toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('button', { name: 'Vedi e paga' }));

    const sheet = await screen.findByTestId('guest-cart-sheet');
    expect(within(sheet).getByTestId('guest-cart-line-o-late')).toHaveTextContent('Approvato · paga entro');
    expect(within(sheet).getByTestId('guest-cart-line-o-breakfast')).toHaveTextContent('Confermato appena paghi');
    fireEvent.click(within(sheet).getByRole('button', { name: /^Paga 54,00\s€ e conferma 2 extra$/ }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extra-orders/payment`, { orderIds: ['o-late', 'o-breakfast'] }, { public: true }));
  });

  it('Quantity_ChangesOnlyTheInstantExtra', async () => {
    mockApi([breakfast, late]);
    vi.mocked(ApiClient.put).mockResolvedValue({ ...breakfast, quantity: 3, amount: 36 });
    renderExtras();
    fireEvent.click(within(await screen.findByTestId('guest-cart-bar')).getByRole('button', { name: 'Vedi e paga' }));

    const sheet = await screen.findByTestId('guest-cart-sheet');
    expect(within(within(sheet).getByTestId('guest-cart-line-o-late')).queryByRole('button', { name: 'Uno in più' })).not.toBeInTheDocument();
    fireEvent.click(within(within(sheet).getByTestId('guest-cart-line-o-breakfast')).getByRole('button', { name: 'Uno in più' }));

    await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith(`${path}/host-extra-orders/o-breakfast/quantity`, { quantity: 3 }, { public: true }));
  });

  it('Remove_CancelsThatExtraOnly', async () => {
    mockApi([breakfast, late]);
    vi.mocked(ApiClient.delete).mockResolvedValue(undefined);
    renderExtras();
    fireEvent.click(within(await screen.findByTestId('guest-cart-bar')).getByRole('button', { name: 'Vedi e paga' }));

    fireEvent.click(within(await screen.findByTestId('guest-cart-sheet')).getByRole('button', { name: 'Annulla richiesta: Late check-out' }));

    await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith(`${path}/host-extra-orders/o-late`, { public: true }));
    expect(ApiClient.delete).toHaveBeenCalledTimes(1);
  });

  it('Offers_InTheCart_ShowTheirStateInsteadOfAddAndPay', async () => {
    mockApi([breakfast, late]);
    renderExtras();

    const card = await screen.findByTestId('guest-extra-offer-breakfast');
    expect(card).toHaveAttribute('data-in-cart', 'true');
    expect(within(card).getByRole('button', { name: 'Togli Colazione dal carrello' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('guest-extra-offer-late')).toHaveTextContent('Approvato · nel carrello');
    expect(screen.queryByRole('heading', { name: 'I tuoi extra' })).not.toBeInTheDocument();
  });

  it('HomeLink_OpensTheCart', async () => {
    mockApi([breakfast]);
    renderExtras('/?cart=1');

    expect(await screen.findByTestId('guest-cart-sheet')).toHaveTextContent('Il tuo carrello');
  });

  it('FlagOff_KeepsAddAndPayOneByOne', async () => {
    mockApi([]);
    renderExtras('/', false);

    expect(within(await screen.findByTestId('guest-extra-offer-linen')).getByRole('button', { name: 'Aggiungi e paga · Cambio biancheria' })).toBeInTheDocument();
    expect(screen.queryByTestId('guest-cart-bar')).not.toBeInTheDocument();
  });
});
