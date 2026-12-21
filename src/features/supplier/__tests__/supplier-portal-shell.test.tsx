import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { UserMenu } from '@/components/auth/user-menu';
import { NavCountPill } from '@/components/layout/nav-count-pill';
import { OrgBadge } from '@/components/org/org-badge';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { navManifest } from '@/config/route-manifest';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { useAuth } from '@/hooks/use-auth';
import { useWorkspace } from '@/hooks/use-workspace';
import i18n from '@/i18n/config';
import { SupplierMoneyTabs } from '../components/supplier-money-tabs';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn() } }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));

const ON: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS, supplierPortalLayout: true, supplierOnlinePayments: true };

function mount(node: ReactNode, flags: FeatureFlags = ON, path = '/app/supplier/dashboard') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url === '/supplier/profile') return { legalName: 'Pulizie Lario Test', photoUrls: [], categories: [], comuni: [] };
    if (url === '/supplier/plan') return { plan: 'Smart', ai: false, smart: true, business: false, sdiLimit: 0, canCheckout: true, canManage: true };
    throw new Error(`unexpected ${url}`);
  });
  vi.mocked(useAuth).mockReturnValue({ user: { name: 'Lara Test', email: 'lara@example.com' }, logout: vi.fn() } as unknown as ReturnType<typeof useAuth>);
  vi.mocked(useWorkspace).mockReturnValue({
    contexts: [], activeContext: 'supplier', isReady: true, setActiveContext: vi.fn(), hasPermission: () => true, getDefaultRoute: () => '/app/supplier/dashboard',
  } as unknown as ReturnType<typeof useWorkspace>);
});

describe('supplier header (board 60)', () => {
  it('shows the business and the plan the server answers, linked to the plan', async () => {
    mount(<OrgBadge />);
    const badge = await screen.findByTestId('org-badge');
    expect(await within(badge).findByText('Pulizie Lario Test')).toBeInTheDocument();
    expect(await within(badge).findByTestId('plan-badge')).toHaveTextContent('Smart');
    expect(badge).toHaveAttribute('href', '/app/supplier/settings?tab=piano');
  });

  it('keeps the link to the billing data while the flag is off', () => {
    mount(<OrgBadge />, DEFAULT_FEATURE_FLAGS);
    expect(screen.getByTestId('org-badge')).toHaveTextContent('Fatturazione');
    expect(ApiClient.get).not.toHaveBeenCalledWith('/supplier/plan');
  });

  it('moves the billing data to the menu of the user', async () => {
    mount(<UserMenu />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Menu utente/ }), { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByTestId('user-menu-supplier-billing')).toHaveTextContent('Fatturazione');
  });
});

describe('Incassi e fatture (board 66)', () => {
  it('draws the earnings and the invoices as tabs', () => {
    mount(<SupplierMoneyTabs />, ON, '/app/supplier/earnings');
    expect(screen.getByTestId('supplier-money-tab-earnings')).toHaveTextContent('Incassi');
    expect(screen.getByTestId('supplier-money-tab-invoices')).toHaveTextContent('Fatture');
  });

  it('draws no tab without online payments', () => {
    const { container } = mount(<SupplierMoneyTabs />, { ...ON, supplierOnlinePayments: false }, '/app/supplier/invoices');
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Impostazioni «Da completare»', () => {
  const settings = navManifest(ON).find((entry) => entry.path === '/app/supplier/settings')!;

  it('is a dot with a name, not a number', () => {
    render(<NavCountPill entry={settings} count={2} />);
    const dot = screen.getByTestId('nav-count');
    expect(dot).toHaveAttribute('data-count-kind', 'supplierSetup');
    expect(dot).not.toHaveTextContent('2');
    expect(dot).toHaveTextContent('da completare');
  });

  it('is not drawn when nothing is left', () => {
    render(<NavCountPill entry={settings} count={0} />);
    expect(screen.queryByTestId('nav-count')).toBeNull();
  });
});
