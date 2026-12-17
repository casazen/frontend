import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { GuestHostExtras } from '../guest-host-extras';
import { approvalProgress, extraStatusLabel, timeLeft, type HostExtraOrder } from '../guest-host-extra-model';

const flags = vi.hoisted(() => ({ guestPortalRedesign: true, guestExtrasPayAfterApproval: true }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags }) }));
vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: () => <p>Stripe payment</p>,
}));
vi.mock('@/components/shared/service-catalog/service-catalog', () => ({
  ServiceCatalog: ({ items, renderAction }: { items: { id: string; name: string }[]; renderAction: (id: string) => React.ReactNode }) => (
    <ul>{items.map((item) => <li key={item.id}>{item.name}{renderAction(item.id)}</li>)}</ul>
  ),
}));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const inTwoHours = () => new Date(Date.now() + 2 * 60 * 60 * 1000 + 60_000).toISOString();
const order = (status: HostExtraOrder['status'], paymentDueAt?: string): HostExtraOrder =>
  ({ id: `o-${status}`, name: 'Kayak', quantity: 1, amount: 45, currency: 'EUR', status, paymentDueAt });

function renderExtras(orders: HostExtraOrder[], offers: unknown[] = [], highlight?: string, focusOffer?: string) {
  vi.mocked(ApiClient.get).mockResolvedValue({ offers, orders });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GuestHostExtras path={path} language="it" highlight={highlight} focusOffer={focusOffer} />
    </QueryClientProvider>,
  );
}

describe('GuestHostExtras', () => {
  afterEach(() => {
    vi.clearAllMocks();
    flags.guestPortalRedesign = true;
  });

  it('ApprovedOrder_ShowsThePaymentBannerWithDeadlineAndProgress', async () => {
    renderExtras([order('ReadyToPay', inTwoHours())], [], 'o-ReadyToPay');

    const banner = await screen.findByTestId('guest-extra-pay-banner');
    expect(within(banner).getByText('Da pagare per confermare')).toBeInTheDocument();
    expect(within(banner).getByText(/Paga entro .* · mancano 2 ore/)).toBeInTheDocument();
    const card = document.getElementById('stay-extra-o-ReadyToPay')!;
    expect(card).toHaveAttribute('data-highlight', 'true');
    expect(within(card).getByRole('list', { name: 'Avanzamento della richiesta' })).toBeInTheDocument();
    expect(within(card).getByText('Approvato', { selector: '[aria-current="step"]' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Paga ora' })).toBeEnabled();
  });

  it('RequestNeedingApproval_IsSentWithoutOpeningAPayment', async () => {
    renderExtras([], [{ id: 'x1', name: 'Colazione', description: '', unitPrice: 15, currency: 'EUR', byQuantity: false, requiresApproval: true }]);
    vi.mocked(ApiClient.post).mockResolvedValue(order('Requested'));

    expect(await screen.findByText('Paghi solo dopo l’approvazione dell’host')).toBeInTheDocument();
    vi.mocked(ApiClient.get).mockResolvedValue({ offers: [], orders: [order('Requested')] });
    fireEvent.click(screen.getByRole('button', { name: 'Richiedi' }));

    expect(await screen.findByText(/Richiesta inviata/)).toBeInTheDocument();
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledTimes(1));
    expect(screen.getByText('In attesa dell’host')).toBeInTheDocument();
  });

  it('RedesignOff_KeepsThePreviousOrderList', async () => {
    flags.guestPortalRedesign = false;
    renderExtras([order('ReadyToPay', inTwoHours())]);

    expect(await screen.findByText('I tuoi ordini')).toBeInTheDocument();
    expect(screen.queryByTestId('guest-extra-pay-banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Avanzamento della richiesta' })).not.toBeInTheDocument();
  });
});

describe('guest host extra model', () => {
  it('FocusOffer_HighlightsTheExtraChosenOnTheHomePage', async () => {
    renderExtras([], [
      { id: 'transfer', name: 'Transfer', description: '', unitPrice: 120, currency: 'EUR', byQuantity: false, requiresApproval: true },
      { id: 'breakfast', name: 'Colazione', description: '', unitPrice: 14, currency: 'EUR', byQuantity: false, requiresApproval: false },
    ], undefined, 'transfer');

    await screen.findByText('Transfer');
    await waitFor(() => expect(document.getElementById('stay-offer-transfer')).toHaveAttribute('data-highlight', 'true'));
    expect(document.getElementById('stay-offer-breakfast')).not.toHaveAttribute('data-highlight');
  });

  it('approvalProgress_FollowsTheApprovalSteps', () => {
    expect(approvalProgress(order('Requested'))).toBe(0);
    expect(approvalProgress(order('ReadyToPay', inTwoHours()))).toBe(1);
    expect(approvalProgress(order('ReadyToPay'))).toBeNull();
    expect(approvalProgress(order('Paid', inTwoHours()))).toBe(2);
    expect(approvalProgress(order('Paid'))).toBeNull();
  });

  it('extraStatusLabel_SaysWhatTheGuestWaitsFor', () => {
    expect(extraStatusLabel('en', order('Requested'))).toBe('Waiting for the host');
    expect(extraStatusLabel('en', order('ReadyToPay', inTwoHours()))).toBe('Approved · to pay');
    expect(extraStatusLabel('en', order('ReadyToPay'))).toBe('Awaiting payment');
    expect(extraStatusLabel('de', order('Paid'))).toBe('Bestätigt');
  });

  it('timeLeft_IsNullOnceTheDeadlinePassed', () => {
    const now = Date.parse('2026-10-09T10:00:00Z');
    expect(timeLeft('en', '2026-10-09T09:59:00Z', now)).toBeNull();
    expect(timeLeft('en', '2026-10-09T10:45:00Z', now)).toBe('45 minutes');
    expect(timeLeft('en', '2026-10-10T10:00:00Z', now)).toBe('24 hours');
  });
});
