import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { trustedSuppliersApi, type TrustedSupplier } from '@/api/trusted-suppliers.api';
import { getSupplierDelegation, setSupplierDelegation } from '@/lib/supplier-delegation';
import type { SupplierServiceRequest } from '@/types/service-request';
import { DelegatedInboxPage, DelegatedServicesPage } from '../delegated-portal-pages';

const api = vi.hoisted(() => ({ fetchSupplierInbox: vi.fn(), acceptSupplierRequests: vi.fn() }));
const work = vi.hoisted(() => ({
  startServiceRequest: vi.fn(), uploadServiceRequestPhoto: vi.fn(),
  markServiceRequestChecklistItem: vi.fn(), completeServiceRequest: vi.fn(),
}));
vi.mock('@/api/service-requests.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/service-requests.api')>()), ...work,
}));
const servicesApi = vi.hoisted(() => ({ fetchSupplierServices: vi.fn() }));

vi.mock('@/api/trusted-suppliers.api', () => ({ trustedSuppliersApi: { getAll: vi.fn() } }));
vi.mock('@/services/supplier-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/supplier-api')>()),
  ...api,
}));
vi.mock('@/api/supplier-services.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/supplier-services.api')>()),
  ...servicesApi,
}));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'tester', context: 'short-rent' }) }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, secondary }: { title: string; secondary?: { label: string; to?: string }[] }) =>
    createElement(
      'div',
      null,
      createElement('h1', null, title),
      ...(secondary ?? []).map((item) => createElement('a', { key: item.label, href: item.to }, item.label)),
    ),
}));

const TRUSTED: TrustedSupplier = {
  id: 'ts-1',
  supplierOrgId: 'org-supplier',
  supplierName: 'TEST Giardini Lario',
  assignedPropertyIds: [],
  autoAcceptEnabled: false,
  delegatedAccessEnabled: true,
  priority: 0,
  visibleInMarketplace: false,
  createdAt: '2026-12-17T10:00:00Z',
};

const AGENCY_REQUEST: SupplierServiceRequest = {
  id: 'r-agency',
  rentalContext: 'ShortRent',
  status: 'Richiesto',
  phase: 'to_answer',
  category: 'cleaning',
  urgency: 'Normal',
  notes: null,
  createdAt: '2026-12-10T08:00:00Z',
  updatedAt: '2026-12-10T08:00:00Z',
  propertyId: 'p-1',
  propertyName: 'Casa Como',
  city: 'Como',
  scheduledFor: '2026-12-20',
  scheduledStart: '2026-12-20T09:00:00Z',
  scheduledEnd: '2026-12-20T11:00:00Z',
  stay: null,
  contactDisclosed: false,
  hostContact: null,
  price: { amountCents: 5000 },
};

function renderAt(path: string, element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/app/short-rent/trusted-suppliers/:trustedSupplierId/portal/*" element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('the supplier portal opened by the agency', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue([TRUSTED]);
    servicesApi.fetchSupplierServices.mockResolvedValue({ items: [], total: 0, limit: 20 });
    api.fetchSupplierInbox.mockResolvedValue({ items: [AGENCY_REQUEST], total: 1, page: 1, pageSize: 50 });
    api.acceptSupplierRequests.mockResolvedValue({ results: [{ id: 'r-agency', accepted: true }], accepted: 1, failed: 0 });
  });

  afterEach(() => setSupplierDelegation(null));

  it('works as the chosen supplier while it is open, and as the agency again once it is left', async () => {
    const view = renderAt('/app/short-rent/trusted-suppliers/ts-1/portal/services', <DelegatedServicesPage />);

    expect(await screen.findByTestId('supplier-delegation-banner')).toHaveTextContent(
      i18n.t('supplier.delegation.banner', { name: 'TEST Giardini Lario' }),
    );
    await waitFor(() => expect(servicesApi.fetchSupplierServices).toHaveBeenCalled());
    expect(getSupplierDelegation()).toEqual({ trustedSupplierId: 'ts-1', supplierOrgId: 'org-supplier', supplierName: 'TEST Giardini Lario' });
    expect(await screen.findByRole('link', { name: i18n.t('supplier.services.actions.add') })).toHaveAttribute(
      'href',
      '/app/short-rent/trusted-suppliers/ts-1/portal/services/new',
    );
    expect(screen.queryByRole('link', { name: i18n.t('supplier.services.actions.showcase') })).not.toBeInTheDocument();

    view.unmount();
    await waitFor(() => expect(getSupplierDelegation()).toBeNull());
  });

  it('shows the requests after moving there from another tab of the portal', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/short-rent/trusted-suppliers/ts-1/portal/services']}>
          <Routes>
            <Route path="/app/short-rent/trusted-suppliers/:trustedSupplierId/portal/services" element={<DelegatedServicesPage />} />
            <Route path="/app/short-rent/trusted-suppliers/:trustedSupplierId/portal/requests" element={<DelegatedInboxPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(servicesApi.fetchSupplierServices).toHaveBeenCalled());

    fireEvent.click(await screen.findByRole('link', { name: i18n.t('supplier.delegation.tabs.requests') }));

    expect(await screen.findByTestId('delegated-request-r-agency')).toBeVisible();
    expect(getSupplierDelegation()?.supplierOrgId).toBe('org-supplier');
  });

  it('does not open the portal of a supplier the admin may not manage', async () => {
    vi.mocked(trustedSuppliersApi.getAll).mockResolvedValue([{ ...TRUSTED, delegatedAccessEnabled: false }]);
    renderAt('/app/short-rent/trusted-suppliers/ts-1/portal/services', <DelegatedServicesPage />);

    expect(await screen.findByTestId('supplier-delegation-unavailable')).toBeVisible();
    expect(getSupplierDelegation()).toBeNull();
    expect(servicesApi.fetchSupplierServices).not.toHaveBeenCalled();
  });

  it('accepts a request of the agency on the supplier’s behalf', async () => {
    renderAt('/app/short-rent/trusted-suppliers/ts-1/portal/requests', <DelegatedInboxPage />);

    fireEvent.click(await screen.findByTestId('delegated-request-accept-r-agency'));

    await waitFor(() => expect(api.acceptSupplierRequests).toHaveBeenCalledWith(['r-agency']));
  });

  it('starts a job and requires the checklist and both photo phases before delegated completion', async () => {
    api.fetchSupplierInbox.mockResolvedValue({ items: [{
      ...AGENCY_REQUEST, status: 'PresoInCarico', phase: 'scheduled', paymentMode: 'Manual',
      scheduledStart: null, scheduledEnd: null, requiredBeforePhotos: 1, requiredAfterPhotos: 2,
      checklist: [{ id: 'cleaning.rooms', done: false }], proofKind: 'OnSite',
    }] });
    renderAt('/app/short-rent/trusted-suppliers/ts-1/portal/requests', <DelegatedInboxPage />);
    fireEvent.click(await screen.findByText(i18n.t('supplier.delegation.requests.start')));
    await waitFor(() => expect(work.startServiceRequest).toHaveBeenCalled());
    const open = screen.getByTestId('delegated-complete-r-agency');
    await waitFor(() => expect(open).toBeEnabled());
    fireEvent.click(open);
    const confirm = await screen.findByTestId('completion-confirm');
    expect(confirm).toBeDisabled();
    const before = screen.getByLabelText(i18n.t('workProof.supplier.addBefore'));
    const after = screen.getByLabelText(i18n.t('workProof.supplier.addAfter'));
    const photo = (n: number) => new File(['image'], `test-${n}.jpg`, { type: 'image/jpeg' });
    fireEvent.change(before, { target: { files: [photo(1)] } });
    await waitFor(() => expect(work.uploadServiceRequestPhoto).toHaveBeenCalledWith('r-agency', expect.any(Array), 'Before'));
    const item = screen.getByRole('checkbox');
    await waitFor(() => expect(item).toBeEnabled());
    fireEvent.click(item);
    await waitFor(() => expect(work.markServiceRequestChecklistItem).toHaveBeenCalledWith('r-agency', 'cleaning.rooms', true));
    await waitFor(() => expect(after).toBeEnabled());
    expect(confirm).toBeDisabled();
    fireEvent.change(after, { target: { files: [photo(2), photo(3)] } });
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(work.uploadServiceRequestPhoto).toHaveBeenCalledWith('r-agency', expect.any(Array), 'After');
    fireEvent.click(confirm);
    await waitFor(() => expect(work.completeServiceRequest).toHaveBeenCalledWith('r-agency', undefined));
  });
});
