import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sdiModuleApi, type SdiModule } from '@/api/sdi-module.api';
import { supplierAiApi } from '@/api/supplier-ai.api';
import { supplierPlanApi, type SupplierPlan } from '@/api/supplier-plan.api';
import { WorkspaceSdiApi } from '@/api/workspace-sdi.api';
import { redirectToStripe } from '@/features/billing/billing-utils';
import i18n from '@/i18n/config';
import { SUPPLIER_INVOICING_PATH, SUPPLIER_PLAN_PATH, SupplierMarketplacePage } from '../marketplace/supplier-marketplace-page';

vi.mock('@/api/supplier-plan.api', () => ({ supplierPlanApi: { read: vi.fn(), checkout: vi.fn() } }));
vi.mock('@/api/supplier-ai.api', () => ({ supplierAiApi: { read: vi.fn(), topUp: vi.fn() } }));
vi.mock('@/api/sdi-module.api', () => ({ sdiModuleApi: { offer: vi.fn(), checkout: vi.fn() } }));
vi.mock('@/api/workspace-sdi.api', () => ({ WorkspaceSdiApi: { status: vi.fn() } }));
vi.mock('@/features/billing/billing-utils', () => ({ redirectToStripe: vi.fn() }));

const FREE: SupplierPlan = { plan: 'Free', ai: false, smart: false, business: false, sdiLimit: 0, canCheckout: true, canManage: false };
const SMART: SupplierPlan = { ...FREE, plan: 'Smart', smart: true, canCheckout: false, canManage: true };
const BUSINESS_AI: SupplierPlan = { ...SMART, plan: 'Business', business: true, ai: true, sdiLimit: 20 };
const SDI: SdiModule = {
  active: true, available: true, sandbox: false, issuerProfileId: 'issuer-1', monthlyDocuments: 20, topUpDocuments: 50,
  monthlyPrice: 0, topUpPrice: 12.9, extraDocuments: 0, version: 'v1', reason: null,
};

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SupplierMarketplacePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(sdiModuleApi.offer).mockResolvedValue({ ...SDI, active: false, issuerProfileId: null });
});
afterEach(cleanup);

it('lets a Smart supplier turn on the AI after confirming the new monthly total, and points to Business or Pro for SDI', async () => {
  vi.mocked(supplierPlanApi.read).mockResolvedValue(SMART);
  vi.mocked(supplierPlanApi.checkout).mockResolvedValue({ url: 'https://billing.stripe.com/p/session/ai' });
  mount();

  const ai = within(await screen.findByTestId('supplier-marketplace-ai'));
  expect(ai.getByTestId('supplier-marketplace-ai-status')).toHaveTextContent('Non attivo');
  fireEvent.click(ai.getByTestId('supplier-marketplace-ai-action'));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText(/15,90/)).toBeVisible();
  expect(supplierPlanApi.checkout).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Continua su Stripe' }));
  await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://billing.stripe.com/p/session/ai'));
  expect(supplierPlanApi.checkout).toHaveBeenCalledWith({ plan: 'Smart', ai: true, requestId: expect.any(String) });

  expect(screen.getByTestId('supplier-marketplace-sdi-plans')).toHaveAttribute('href', SUPPLIER_PLAN_PATH);
  expect(screen.getByTestId('supplier-marketplace-top-up-ai-reason')).toHaveTextContent('Disponibile dopo aver attivato «AI operativa».');
  expect(screen.getByTestId('supplier-marketplace-top-up-sdi-reason')).toHaveTextContent('Business o Pro');
  expect(supplierAiApi.read).not.toHaveBeenCalled();
  expect(WorkspaceSdiApi.status).not.toHaveBeenCalled();
});

it('tells a Free supplier that the AI starts from Smart and links the plans', async () => {
  vi.mocked(supplierPlanApi.read).mockResolvedValue(FREE);
  mount();

  expect(await screen.findByTestId('supplier-marketplace-ai-reason')).toHaveTextContent('Disponibile da Smart.');
  expect(screen.getByTestId('supplier-marketplace-ai-plans')).toHaveAttribute('href', SUPPLIER_PLAN_PATH);
  expect(screen.queryByTestId('supplier-marketplace-ai-action')).toBeNull();
});

it('sells AI and SDI top-ups to a Business supplier with AI, each after a confirmation', async () => {
  vi.mocked(supplierPlanApi.read).mockResolvedValue(BUSINESS_AI);
  vi.mocked(sdiModuleApi.offer).mockResolvedValue(SDI);
  vi.mocked(supplierAiApi.read).mockResolvedValue({
    balance: { includedTokens: 2_000_000, topUpTokens: 0, usedTokens: 1_600_000, remainingTokens: 400_000 }, canTopUp: true, services: [], requests: [],
  });
  vi.mocked(supplierAiApi.topUp).mockResolvedValue({ url: 'https://checkout.stripe.com/ai-top-up' });
  vi.mocked(WorkspaceSdiApi.status).mockResolvedValue({
    available: true, sandbox: false, addonActive: true, delegated: true, topUpPrice: 12.9, topUpDocuments: 50,
    issuers: [{ profileId: 'issuer-1', name: 'Pulizie TEST', vat: '00000000000', owner: false, delegated: true, active: true, used: 17, included: 20, extra: 0, remaining: 3 }],
  });
  vi.mocked(sdiModuleApi.checkout).mockResolvedValue({ url: 'https://checkout.stripe.com/sdi-top-up' });
  mount();

  expect(await screen.findByTestId('supplier-marketplace-ai-open')).toHaveAttribute('href', '/app/supplier/ai');
  expect(screen.getByTestId('supplier-marketplace-sdi-open')).toHaveAttribute('href', SUPPLIER_INVOICING_PATH);
  expect(screen.getByTestId('supplier-marketplace-sdi')).toHaveTextContent('Inclusa nel piano Business · 20 fatture al mese');

  const aiTopUp = within(screen.getByTestId('supplier-marketplace-top-up-ai'));
  expect(await aiTopUp.findByText('Restano 400.000 token')).toBeVisible();
  fireEvent.click(aiTopUp.getByTestId('supplier-marketplace-top-up-ai-action'));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Continua su Stripe' }));
  await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/ai-top-up'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  const sdiTopUp = within(screen.getByTestId('supplier-marketplace-top-up-sdi'));
  expect(await sdiTopUp.findByText('Restano 3 fatture questo mese')).toBeVisible();
  fireEvent.click(sdiTopUp.getByTestId('supplier-marketplace-top-up-sdi-action'));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Continua su Stripe' }));
  await waitFor(() => expect(sdiModuleApi.checkout).toHaveBeenCalledWith(true, { issuerProfileId: 'issuer-1', version: 'v1', kind: 'topup' }));
  await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/sdi-top-up'));
});

it('offers a retry when the plan cannot be read', async () => {
  vi.mocked(supplierPlanApi.read).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(FREE);
  mount();

  expect(await screen.findByText('Non riesco a caricare gli add-on.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
  expect(await screen.findByTestId('supplier-marketplace-ai')).toBeVisible();
});
