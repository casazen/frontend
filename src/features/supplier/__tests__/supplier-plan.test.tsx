import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { supplierPlanApi } from '@/api/supplier-plan.api';
import { redirectToStripe } from '@/features/billing/billing-utils';
import i18n from '@/i18n/config';
import { SupplierPlanPanel } from '../settings/supplier-plan-panel';
import { SupplierDeadlines } from '../invoicing/supplier-deadlines';

vi.mock('@/api/supplier-plan.api', () => ({ supplierPlanApi: { read: vi.fn(), checkout: vi.fn(), deadlines: vi.fn(), remind: vi.fn(), report: vi.fn() } }));
vi.mock('@/features/billing/billing-utils', () => ({ redirectToStripe: vi.fn() }));

const base = { plan: 'Free' as const, ai: false, smart: false, business: false, sdiLimit: 0, canManage: false, canCheckout: true };
const business = { ...base, plan: 'Business' as const, business: true, smart: true, sdiLimit: 20, canCheckout: false, canManage: true };

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(supplierPlanApi.read).mockResolvedValue(base);
  vi.mocked(supplierPlanApi.checkout).mockResolvedValue({ url: 'https://checkout.stripe.com/example' });
});

function mount() {
  render(<QueryClientProvider client={new QueryClient()}><SupplierPlanPanel /><SupplierDeadlines /></QueryClientProvider>);
}

it('keeps Free on the platform and explicitly confirms Business with AI', async () => {
  mount();
  fireEvent.click(await screen.findByRole('checkbox', { name: /Aggiungi AI/ }));
  expect(screen.queryByRole('button', { name: 'Scegli Free' })).toBeNull();
  expect(supplierPlanApi.deadlines).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Scegli Business' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText(/21,90 al mese/)).toBeVisible();
  expect(supplierPlanApi.checkout).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Continua su Stripe' }));
  await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
  expect(supplierPlanApi.checkout).toHaveBeenCalledWith({ plan: 'Business', ai: true, requestId: expect.any(String) });
  expect(screen.getByText(/Piano attuale · Free/)).toBeVisible();
});

it('opens subscription management and gates reminders on the server decision', async () => {
  vi.mocked(supplierPlanApi.read).mockResolvedValue(business);
  vi.mocked(supplierPlanApi.checkout).mockResolvedValue({ url: 'https://billing.stripe.com/p/session/xyz' });
  const row = { id: 'one', title: 'Pulizia', amountCents: 15000, currency: 'EUR', dueDate: '2027-01-15', status: 'Requested', overdue: true, canRemind: true, lastReminderAt: null };
  vi.mocked(supplierPlanApi.deadlines).mockResolvedValue({ items: [row, { ...row, id: 'two', status: 'Held', canRemind: false, overdue: false }] });
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /Gestisci abbonamento/ }));
  await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://billing.stripe.com/p/session/xyz'));
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(await screen.findByTestId('supplier-deadlines-filters-button'));
  fireEvent.change(await screen.findByLabelText('Mese di riferimento'), { target: { value: '2027-01' } });
  fireEvent.click(screen.getByTestId('supplier-deadlines-filters-button'));
  fireEvent.click(await screen.findByRole('button', { name: 'Invia sollecito' }));
  expect(supplierPlanApi.remind).not.toHaveBeenCalled();
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Invia sollecito' }));
  await waitFor(() => expect(supplierPlanApi.remind).toHaveBeenCalledWith('one', expect.anything()));
  fireEvent.click(screen.getByTestId('supplier-deadlines-filters-button'));
  fireEvent.click(await screen.findByRole('button', { name: 'Scarica CSV per il commercialista' }));
  await waitFor(() => expect(supplierPlanApi.report).toHaveBeenCalledWith('2027-01', expect.anything()));
});
