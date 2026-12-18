import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n/config';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { SupplierPicker } from '@/types/service-request';
import { SupplierServices } from '../components/supplier-sections';

const SUPPLIER_ID = '0b9a8f12-3c4d-4e5f-8a7b-6c5d4e3f2a10';
const SERVICE_ID = '5f6e7d8c-9b0a-4c1d-8e2f-3a4b5c6d7e8f';
const PROPERTY_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

const supplier = {
  orgId: SUPPLIER_ID,
  legalName: 'Esempio Escursioni TEST',
  phone: '',
  email: 'fornitore@example.com',
  categories: ['excursions'],
  services: [{
    id: SERVICE_ID, name: 'Escursione di prova', category: 'excursions', durationMinutes: 240,
    priceFromCents: 22000, priceUnit: 'PerJob', requiresQuote: false,
  }],
} as unknown as SupplierPicker;

function renderServices(canWrite: boolean, path = '/app/short-rent/marketplace/suppliers/x') {
  const workspace = { hasPermission: vi.fn((_: string, permission: string) => permission !== 'servicerequest.write' || canWrite) } as unknown as WorkspaceContextValue;
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <MemoryRouter initialEntries={[path]}>
        <SupplierServices supplier={supplier} />
      </MemoryRouter>
    </WorkspaceContext.Provider>,
  );
}

afterEach(cleanup);

describe('SupplierServices', () => {
  it('opens the request wizard filled in with the supplier, the service and its category', () => {
    renderServices(true, `/app/short-rent/marketplace/suppliers/x?propertyId=${PROPERTY_ID}`);

    const link = screen.getByTestId(`marketplace-request-${SERVICE_ID}`);
    const url = new URL(link.getAttribute('href')!, 'https://app.example.com');
    expect(url.pathname).toBe('/app/short-rent/interventions/request');
    expect(url.searchParams.get('supplierOrgId')).toBe(SUPPLIER_ID);
    expect(url.searchParams.get('serviceId')).toBe(SERVICE_ID);
    expect(url.searchParams.get('type')).toBe('excursions');
    expect(url.searchParams.get('propertyId')).toBe(PROPERTY_ID);
  });

  it('shows no request button to whoever cannot request an intervention', () => {
    renderServices(false);

    expect(screen.getByText('Escursione di prova')).toBeInTheDocument();
    expect(screen.queryByTestId(`marketplace-request-${SERVICE_ID}`)).not.toBeInTheDocument();
  });
});
