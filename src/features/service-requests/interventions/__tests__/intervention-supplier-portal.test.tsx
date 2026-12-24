import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { fetchIntervention } from '@/api/service-requests.api';
import { trustedSuppliersApi, type TrustedSupplier } from '@/api/trusted-suppliers.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { ServiceRequest } from '@/types/service-request';
import { InterventionDetailPage } from '../intervention-page';

const workspace = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    activeContext: 'short-rent',
    contexts: [],
    hasPermission: (context: string, permission: string) => workspace.permissions.has(`${context}:${permission}`),
  }),
}));
vi.mock('@/api/service-requests.api', async (original) => ({
  ...(await original<typeof import('@/api/service-requests.api')>()),
  fetchIntervention: vi.fn(),
}));
vi.mock('@/api/trusted-suppliers.api', () => ({ trustedSuppliersApi: { getAll: vi.fn() } }));
vi.mock('@/features/owner-accounting/components/cleaning-vat-dialog', () => ({ CleaningVatQuestionHost: () => null }));

const REQUEST = {
  id: 'sr-1',
  orgId: 'org-1',
  propertyId: 'prop-1',
  propertyName: 'Villa Ulivo TEST',
  supplierOrgId: 'sup-1',
  supplierName: 'Pulizie Test',
  supplierContact: { email: 'pulizie@example.com', hostOrigin: true },
  category: 'cleaning',
  urgency: 'Normal',
  status: 'PresoInCarico',
  chargeToGuest: false,
  createdAt: '2026-12-18T08:50:00Z',
  updatedAt: '2026-12-18T08:50:00Z',
  availableActions: [],
} as unknown as ServiceRequest;

const TRUSTED: TrustedSupplier = {
  id: 'trusted-1',
  supplierOrgId: 'sup-1',
  autoAcceptEnabled: false,
  assignedPropertyIds: [],
  priority: 0,
  visibleInMarketplace: false,
  delegatedAccessEnabled: true,
  createdAt: '2026-12-01T08:00:00Z',
};

function renderPage(flag = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, supplierDelegatedAccess: flag }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/short-rent/interventions/sr-1']}>
          <Routes>
            <Route path="/app/short-rent/interventions/:id" element={<InterventionDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  workspace.permissions = new Set(['short-rent:org.billing.admin']);
  vi.mocked(fetchIntervention).mockResolvedValue(REQUEST);
  vi.mocked(trustedSuppliersApi.getAll).mockReset().mockResolvedValue([TRUSTED]);
});
afterEach(cleanup);

describe('«Apri portale fornitore» on the intervention', () => {
  it('opens the portal of the trusted supplier that lets the agency in, even without a phone number', async () => {
    renderPage();
    expect(await screen.findByRole('link', { name: 'Apri portale fornitore' })).toHaveAttribute(
      'href',
      '/app/short-rent/trusted-suppliers/trusted-1/portal/services',
    );
  });

  it.each([
    ['the access is off', { ...TRUSTED, delegatedAccessEnabled: false }],
    ['the access is of another supplier', { ...TRUSTED, supplierOrgId: 'sup-2' }],
  ])('is not there when %s', async (_, supplier) => {
    vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue([supplier]);
    renderPage();
    await screen.findByTestId('intervention-supplier');
    await waitFor(() => expect(trustedSuppliersApi.getAll).toHaveBeenCalled());
    await vi.mocked(trustedSuppliersApi.getAll).mock.results[0].value;
    expect(screen.queryByTestId('intervention-supplier-portal')).not.toBeInTheDocument();
  });

  it('is not there, and the list is not asked for, for a collaborator or with the flag off', async () => {
    workspace.permissions = new Set(['short-rent:property.write']);
    renderPage();
    await screen.findByTestId('intervention-supplier');
    cleanup();
    workspace.permissions = new Set(['short-rent:org.billing.admin']);
    renderPage(false);
    await screen.findByTestId('intervention-supplier');
    expect(screen.queryByTestId('intervention-supplier-portal')).not.toBeInTheDocument();
    expect(trustedSuppliersApi.getAll).not.toHaveBeenCalled();
  });
});
