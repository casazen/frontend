import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import { loadStripe } from '@stripe/stripe-js';
import { ApiClient } from '@/api/client';
import type { OpenSubscriptionInvoice, SubscriptionPayment } from '@/api/subscription-payment.api';
import i18n from '@/i18n/config';
import { SubscriptionPaymentPanel } from '../subscription-payment-panel';
import { cardLabel, payableTotal } from '../subscription-payment-model';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: ({ onSubmitted, submitLabel }: { onSubmitted: (status: string, id: string) => void; submitLabel: string }) => (
    <button type="button" onClick={() => onSubmitted('succeeded', 'seti_confirmed')}>{submitLabel}</button>
  ),
}));

const invoice = (id: string, number: string, overdue = true): OpenSubscriptionInvoice => ({
  id, number, amountDue: 4392, currency: 'eur', createdAt: '2026-11-15T00:00:00Z', dueDate: '2026-12-15T00:00:00Z',
  periodStart: '2026-11-15T00:00:00Z', periodEnd: '2026-12-15T00:00:00Z', overdue, fromSubscription: true,
});
const visa = { type: 'card', brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030 };
const state = (overrides: Partial<SubscriptionPayment> = {}): SubscriptionPayment => ({
  card: visa, automaticCharge: true, openInvoices: [invoice('in_13', 'CZTEST-0013'), invoice('in_3', 'CZTEST-0003')], publishableKey: 'pk_test_x', ...overrides,
});

function show(scope: 'workspace' | 'supplier' = 'workspace') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><SubscriptionPaymentPanel scope={scope} /></QueryClientProvider>);
}

const euro = (text: string) => new RegExp(text.replaceAll('?', '\\?').replaceAll(' ', '\\s*'));

describe('SubscriptionPaymentPanel', () => {
  afterEach(cleanup);
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.resetAllMocks();
  });

  it('pays every open invoice with the saved card after one confirmation', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state());
    vi.mocked(ApiClient.post).mockResolvedValue({ outcome: 'paid', clientSecret: null, declineCode: null });
    show();

    expect(await screen.findByText('CZTEST-0013')).toBeVisible();
    expect(screen.getByTestId('subscription-card')).toHaveTextContent('Visa •••• 4242');
    expect(screen.getByText(i18n.t('subscriptionPayment.method.automatic'))).toBeVisible();
    fireEvent.click(screen.getByTestId('subscription-pay-all'));

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(euro('Paghi 87,84 € con Visa •••• 4242?'))).toBeVisible();
    fireEvent.click(dialog.getByRole('button', { name: euro('Paga 87,84 €') }));

    await waitFor(() => expect(screen.getByTestId('subscription-payment-outcome')).toHaveTextContent('CZTEST-0013, CZTEST-0003'));
    expect(ApiClient.post).toHaveBeenNthCalledWith(1, '/billing/payment/invoices/in_13/pay');
    expect(ApiClient.post).toHaveBeenNthCalledWith(2, '/billing/payment/invoices/in_3/pay');
  });

  it('asks for a card first when none is saved, then pays once it is saved', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state({ card: null, automaticCharge: false, openInvoices: [invoice('in_13', 'CZTEST-0013')] }));
    vi.mocked(ApiClient.post).mockImplementation(async (url: string) => (url.endsWith('/card-setup')
      ? { setupIntentId: 'seti_1', clientSecret: 'seti_1_secret', publishableKey: 'pk_test_x' }
      : { outcome: 'paid', clientSecret: null, declineCode: null }));
    vi.mocked(ApiClient.put).mockResolvedValue(state({ openInvoices: [invoice('in_13', 'CZTEST-0013')] }));
    show('supplier');

    fireEvent.click(await screen.findByRole('button', { name: /Paga la fattura CZTEST-0013/ }));
    const save = await screen.findByRole('button', { name: i18n.t('subscriptionPayment.method.save') });
    expect(screen.getByRole('button', { name: /Paga la fattura CZTEST-0013/ })).toBeDisabled();
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
    fireEvent.click(save);

    await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith('/supplier/billing/payment/card', { setupIntentId: 'seti_confirmed' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: euro('Paga 43,92 €') }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/supplier/billing/payment/invoices/in_13/pay'));
    expect(ApiClient.post).toHaveBeenCalledWith('/supplier/billing/payment/card-setup');
  });

  it('opens the bank authentication of Stripe when the payment needs it', async () => {
    const handleNextAction = vi.fn().mockResolvedValue({ paymentIntent: { status: 'succeeded' } });
    vi.mocked(loadStripe).mockResolvedValue({ handleNextAction } as never);
    vi.mocked(ApiClient.get).mockResolvedValue(state({ openInvoices: [invoice('in_13', 'CZTEST-0013')] }));
    vi.mocked(ApiClient.post).mockResolvedValue({ outcome: 'requires_action', clientSecret: 'pi_secret', declineCode: null });
    show();

    fireEvent.click(await screen.findByRole('button', { name: /Paga la fattura CZTEST-0013/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: euro('Paga 43,92 €') }));

    await waitFor(() => expect(handleNextAction).toHaveBeenCalledWith({ clientSecret: 'pi_secret' }));
    expect(loadStripe).toHaveBeenCalledWith('pk_test_x');
    expect(await screen.findByTestId('subscription-payment-outcome')).toHaveTextContent('CZTEST-0013');
  });

  it('says the bank declined and offers to change the card', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state({ openInvoices: [invoice('in_13', 'CZTEST-0013')] }));
    vi.mocked(ApiClient.post).mockResolvedValue({ outcome: 'declined', clientSecret: null, declineCode: 'card_declined' });
    show();

    fireEvent.click(await screen.findByRole('button', { name: /Paga la fattura CZTEST-0013/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: euro('Paga 43,92 €') }));

    const outcome = await screen.findByRole('alert');
    expect(outcome).toHaveTextContent(i18n.t('subscriptionPayment.outcome.declined'));
    expect(within(outcome).getByRole('button', { name: i18n.t('subscriptionPayment.method.change') })).toBeVisible();
  });

  it('retries only the API save after Stripe has already confirmed the card', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state({ card: null, automaticCharge: false }));
    vi.mocked(ApiClient.post).mockResolvedValue({ setupIntentId: 'seti_1', clientSecret: 'test', publishableKey: 'pk_test_x' });
    vi.mocked(ApiClient.put).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(state());
    show();
    fireEvent.click(await screen.findByTestId('subscription-card-change'));
    const save = { name: i18n.t('subscriptionPayment.method.save') };
    fireEvent.click(await screen.findByRole('button', save));
    expect(await screen.findByRole('alert')).toBeVisible();
    fireEvent.click(screen.getByRole('button', save));
    expect(await screen.findByText(i18n.t('subscriptionPayment.method.automatic'))).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
    expect(ApiClient.put).toHaveBeenCalledTimes(2);
    expect(ApiClient.put).toHaveBeenLastCalledWith('/billing/payment/card', { setupIntentId: 'seti_confirmed' });
  });

  it('keeps paid Stripe PDFs visible when there are no open invoices', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state({ openInvoices: [], paidInvoices: [
      { number: 'CZ-42', amountPaid: 1200, currency: 'eur', paidAt: '2026-12-01T10:00:00Z', pdfUrl: 'https://pay.stripe.com/test/pdf' },
    ] }));
    show();
    expect(await screen.findByRole('link', { name: /PDF Stripe CZ-42/ })).toHaveAttribute('href', 'https://pay.stripe.com/test/pdf');
    expect(screen.queryByTestId('subscription-open-invoices')).toBeNull();
  });

  it('shows only the card when nothing is open', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue(state({ openInvoices: [] }));
    show();
    expect(await screen.findByTestId('subscription-payment-method')).toBeVisible();
    expect(screen.queryByTestId('subscription-open-invoices')).toBeNull();
  });

  it('renders nothing for an organization without a Stripe customer', async () => {
    const response = { status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'billing_no_customer' } };
    vi.mocked(ApiClient.get).mockRejectedValue(new AxiosError('conflict', 'ERR_BAD_REQUEST', response.config, null, response));
    const { container } = show();
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe('subscription payment model', () => {
  it('sums only invoices of one currency', () => {
    const invoices = [invoice('a', 'A'), invoice('b', 'B')];
    expect(payableTotal(invoices, ['a', 'b'])).toEqual({ amount: 8784, currency: 'eur' });
    expect(payableTotal([invoices[0], { ...invoices[1], currency: 'chf' }], ['a', 'b'])).toBeNull();
    expect(payableTotal(invoices, [])).toBeNull();
  });

  it('names the card by brand and SEPA debits by kind', () => {
    const t = i18n.getFixedT('it');
    expect(cardLabel(visa, t)).toBe('Visa •••• 4242');
    expect(cardLabel({ ...visa, type: 'sepa_debit', brand: null, last4: '3000' }, t)).toBe('Addebito SEPA •••• 3000');
  });
});
