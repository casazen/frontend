import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/config';
import { ApiClient } from '@/api/client';
import type { BillingSubscription } from '@/types';
import { BasePlan } from '../base-plan';

vi.mock('@/api/client', () => ({ ApiClient: { post: vi.fn(async () => ({ status: 'already_active' })) } }));

const subscription: BillingSubscription = {
  commercialCatalog: 4, planTier: 'Starter', status: 'active', currentPeriodEnd: null, seats: 2,
  billingCountry: 'IT', vatId: null, billablePropertyCount: 2, roomQuantity: 3,
};

function show(plan: BillingSubscription, editable = true) {
  render(<QueryClientProvider client={new QueryClient()}>
    <BasePlan subscription={plan} editable={editable} usage={{ properties: { used: 2, max: 3 }, seats: { used: 2, max: null } }} />
  </QueryClientProvider>);
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Property changes on Base', () => {
  it('keeps the existing contract readable when sales are paused', () => {
    show(subscription, false);
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.getAllByText(/20 al mese/)[0]).toBeVisible();
  });
  it('prevents a reduction below the active property count', () => {
    show(subscription);
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } });
    expect(screen.getByRole('button', { name: /Aggiorna immobili/ })).toBeDisabled();
    expect(ApiClient.post).not.toHaveBeenCalled();
  });
  it.each([['Starter', 4, 24], ['Agency', 14, 56]] as const)('confirms the new %s base cost before charging', async (planTier, unitPriceMonthly, total) => {
    show({ ...subscription, planTier });
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '4' } });
    expect(screen.getByText(/Differenza mensile/)).toHaveTextContent(String(unitPriceMonthly));
    expect(screen.getByText(/Stima ·/)).toHaveTextContent(String(total));
    expect(ApiClient.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Aggiorna immobili/ }));
    expect(ApiClient.post).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(total + ' al mese');
    fireEvent.click(within(dialog).getByRole('button', { name: /Aggiorna immobili/ }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/billing/base31/properties', {
      quantity: 4, previousQuantity: 3, planTier, unitPriceMonthly,
    }));
  });
});
