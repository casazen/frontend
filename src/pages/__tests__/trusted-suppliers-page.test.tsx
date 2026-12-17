import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { trustedSuppliersApi } from '@/api/trusted-suppliers.api';
import { propertiesApi } from '@/api/properties.api';
import { MemoryRouter } from 'react-router-dom';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { TrustedSuppliersPage } from '../TrustedSuppliersPage';

vi.mock('@/api/trusted-suppliers.api', () => ({
  trustedSuppliersApi: { getAll: vi.fn(), invite: vi.fn(), updateAutoAccept: vi.fn(), updateDelegatedAccess: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));

const COMO = { id: 'p-como', name: 'Casa Como' };
const LUGANO = { id: 'p-lugano', name: 'Casa Lugano' };

function renderPage({ delegation = false }: { delegation?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const flags = { ...DEFAULT_FEATURE_FLAGS, supplierDelegatedAccess: delegation };
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <MemoryRouter>
          <TrustedSuppliersPage />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('TrustedSuppliersPage invite (bug #977)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue([
      {
        id: 'ts-1',
        supplierOrgId: 'org-1',
        assignedPropertyIds: [COMO.id],
        autoAcceptEnabled: true,
        priority: 0,
        visibleInMarketplace: false,
        createdAt: '2026-11-19T10:00:00Z',
      },
    ]);
    vi.mocked(propertiesApi.getAll).mockResolvedValue([COMO, LUGANO] as never);
    vi.mocked(trustedSuppliersApi.invite).mockResolvedValue(undefined);
  });

  it('sends the email and the properties picked by name, never typed ids', async () => {
    renderPage();

    fireEvent.click(await screen.findByTestId('invite-supplier-button'));
    fireEvent.change(screen.getByTestId('invite-email-input'), { target: { value: ' fornitore@example.com ' } });
    fireEvent.change(screen.getByLabelText(i18n.t('supplier.identity.vat')), { target: { value: 'IT12345678901' } });
    fireEvent.click(await screen.findByLabelText(LUGANO.name));
    fireEvent.click(screen.getByTestId('invite-submit-button'));

    await waitFor(() =>
      expect(trustedSuppliersApi.invite).toHaveBeenCalledWith({ email: 'fornitore@example.com', vatNumber: 'IT12345678901', propertyIds: [LUGANO.id] }),
    );
  });

  it('saves automatic acceptance for the selected supplier and displays the saved setting', async () => {
    const suppliers = await trustedSuppliersApi.getAll();
    vi.mocked(trustedSuppliersApi.updateAutoAccept).mockImplementation(async (id, enabled) => {
      vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue(
        suppliers.map(supplier => supplier.id === id ? { ...supplier, autoAcceptEnabled: enabled } : supplier),
      );
    });

    renderPage();
    fireEvent.click(await screen.findByTestId('edit-supplier-ts-1'));
    const toggle = screen.getByRole('switch', { name: i18n.t('supplier.trusted.autoAccept') });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.save'), exact: true }));

    expect(await screen.findByText(i18n.t('supplier.trusted.autoAcceptOff'))).toBeVisible();
    expect(trustedSuppliersApi.updateAutoAccept).toHaveBeenCalledWith('ts-1', false);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByTestId('edit-supplier-ts-1'));
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('confirms removal of the chosen supplier in the dialog', async () => {
    vi.mocked(trustedSuppliersApi.remove).mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(await screen.findByTestId('remove-supplier-ts-1'));
    expect(screen.getByRole('dialog')).toHaveTextContent('org-1');
    expect(trustedSuppliersApi.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi', exact: true }));
    await waitFor(() => expect(trustedSuppliersApi.remove).toHaveBeenCalledWith('ts-1'));
  });

  it('blocks the invite while the property scope is loading or unavailable and lets the host retry', async () => {
    let failRead!: (reason: Error) => void;
    vi.mocked(propertiesApi.getAll)
      .mockImplementationOnce(() => new Promise((_, reject) => { failRead = reject; }))
      .mockResolvedValueOnce([]);
    renderPage();
    fireEvent.click(await screen.findByTestId('invite-supplier-button'));
    fireEvent.change(screen.getByTestId('invite-email-input'), { target: { value: 'supplier@example.com' } });
    expect(screen.getByTestId('invite-submit-button')).toBeDisabled();
    expect(screen.getByText('Caricamento delle proprietà…')).toBeVisible();
    failRead(new Error('unavailable'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossibile caricare le proprietà');
    expect(screen.getByTestId('invite-submit-button')).toBeDisabled();
    expect(trustedSuppliersApi.invite).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    await waitFor(() => expect(screen.getByTestId('invite-submit-button')).toBeEnabled());
    fireEvent.click(screen.getByTestId('invite-submit-button'));
    await waitFor(() => expect(trustedSuppliersApi.invite).toHaveBeenCalledWith({ email: 'supplier@example.com', propertyIds: [] }));
  });

  it('shows the assigned properties by name', async () => {
    renderPage();

    expect(await screen.findByTestId(`property-${COMO.id}`)).toHaveTextContent(COMO.name);
  });
});

describe('TrustedSuppliersPage portal on the supplier’s behalf', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue([
      {
        id: 'ts-1',
        supplierOrgId: 'org-1',
        supplierName: 'TEST Giardini',
        assignedPropertyIds: [],
        autoAcceptEnabled: false,
        delegatedAccessEnabled: false,
        priority: 0,
        visibleInMarketplace: false,
        createdAt: '2026-12-17T10:00:00Z',
      },
    ]);
    vi.mocked(propertiesApi.getAll).mockResolvedValue([] as never);
    vi.mocked(trustedSuppliersApi.invite).mockResolvedValue(undefined);
    vi.mocked(trustedSuppliersApi.updateDelegatedAccess).mockResolvedValue(undefined);
  });

  it('hides the option, the status and the portal while the feature is off', async () => {
    renderPage();
    fireEvent.click(await screen.findByTestId('invite-supplier-button'));
    expect(screen.queryByTestId('invite-delegated-access')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delegated-access-status-ts-1')).not.toBeInTheDocument();
  });

  it('asks for the access in the invite only when the admin ticks it', async () => {
    renderPage({ delegation: true });
    fireEvent.click(await screen.findByTestId('invite-supplier-button'));
    fireEvent.change(screen.getByTestId('invite-email-input'), { target: { value: 'fornitore@example.com' } });
    fireEvent.click(screen.getByRole('checkbox', { name: i18n.t('supplier.trusted.delegatedAccess') }));
    await waitFor(() => expect(screen.getByTestId('invite-submit-button')).toBeEnabled());
    fireEvent.click(screen.getByTestId('invite-submit-button'));

    await waitFor(() =>
      expect(trustedSuppliersApi.invite).toHaveBeenCalledWith({ email: 'fornitore@example.com', propertyIds: [], delegatedAccess: true }),
    );
  });

  it('turns the access on from the settings and then offers the supplier’s portal', async () => {
    const suppliers = await trustedSuppliersApi.getAll();
    vi.mocked(trustedSuppliersApi.updateDelegatedAccess).mockImplementation(async (id, enabled) => {
      vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue(
        suppliers.map((supplier) => (supplier.id === id ? { ...supplier, delegatedAccessEnabled: enabled } : supplier)),
      );
    });

    renderPage({ delegation: true });
    expect(await screen.findByTestId('delegated-access-status-ts-1')).toHaveTextContent(i18n.t('supplier.trusted.delegatedAccessOff'));
    expect(screen.queryByTestId('open-supplier-portal-ts-1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('edit-supplier-ts-1'));
    fireEvent.click(screen.getByRole('switch', { name: i18n.t('supplier.trusted.delegatedAccess') }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.save'), exact: true }));

    await waitFor(() => expect(trustedSuppliersApi.updateDelegatedAccess).toHaveBeenCalledWith('ts-1', true));
    expect(trustedSuppliersApi.updateAutoAccept).not.toHaveBeenCalled();
    const portal = await screen.findByTestId('open-supplier-portal-ts-1');
    expect(portal).toHaveAttribute('href', '/app/short-rent/trusted-suppliers/ts-1/portal/services');
    expect(portal).toHaveTextContent(i18n.t('supplier.trusted.openPortal'));
  });
});
