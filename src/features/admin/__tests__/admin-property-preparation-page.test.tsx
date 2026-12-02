import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { propertyPreparationApi, type PreparationRow } from '@/api/property-activation.api';
import i18n from '@/i18n/config';
import { AdminPropertyPreparationPage } from '../admin-property-preparation-page';

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/api/property-activation.api', () => ({
  propertyActivationApi: { record: vi.fn() },
  propertyPreparationApi: { candidates: vi.fn(), recent: vi.fn(), start: vi.fn(), supplierReference: vi.fn(), resume: vi.fn() },
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { unmount } = render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}><AdminPropertyPreparationPage /></QueryClientProvider>
    </I18nextProvider>,
  );
  return { client, close: () => { unmount(); client.clear(); } };
}

describe('AdminPropertyPreparationPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('lists existing properties without a file and starts a batch only with selected ready properties', async () => {
    vi.mocked(propertyPreparationApi.candidates).mockResolvedValue({
      hasMore: false,
      items: [
        { orgId: 'quokka', organizationName: 'Quokka360', propertyId: 'lario', propertyName: 'Lario Suite Brienno', missingFields: [] },
        { orgId: 'quokka', organizationName: 'Quokka360', propertyId: 'urban', propertyName: 'Urban Residence 06', missingFields: ['location', 'contact.phone'] },
        { orgId: 'quokka', organizationName: 'Quokka360', propertyId: 'florida', propertyName: 'Florida Ascona Room 10', missingFields: ['location'] },
      ],
    });
    vi.mocked(propertyPreparationApi.recent).mockResolvedValue([]);
    vi.mocked(propertyPreparationApi.start).mockResolvedValue({ id: 'batch', rows: [] });

    const { close } = renderPage();

    const ready = await screen.findByRole('checkbox', { name: /Lario Suite Brienno/ });
    expect(ready).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Urban Residence 06.*coordinate.*telefono/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Florida Ascona Room 10/ })).toBeDisabled();
    const start = screen.getByRole('button', { name: 'Prepara gli immobili selezionati' });
    expect(start).toBeDisabled();
    fireEvent.click(ready);
    fireEvent.click(start);

    await waitFor(() => expect(propertyPreparationApi.start).toHaveBeenCalledWith([{ orgId: 'quokka', propertyId: 'lario' }]));
    close();
  });

  it('waits for the saved provider reference and the server result before showing the property as ready', async () => {
    let rows: PreparationRow[] = [{
      id: 'item',
      batchId: 'batch',
      orgId: 'agency',
      propertyId: 'property',
      propertyName: 'Sample apartment',
      status: 'WaitingForLicense',
      accommodationId: '12345',
      supplierReference: null,
      errorCode: null,
      updatedAt: '2026-11-25T13:35:45Z',
    }];
    vi.mocked(propertyPreparationApi.candidates).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(propertyPreparationApi.recent).mockImplementation(async () => rows);
    vi.mocked(propertyPreparationApi.supplierReference).mockImplementation(async (_batchId, supplierReference) => {
      rows = rows.map((row) => ({ ...row, supplierReference }));
    });
    vi.mocked(propertyPreparationApi.resume).mockResolvedValue(undefined);
    const { close } = renderPage();

    expect(await screen.findByText('Manca il riferimento Octorate')).toBeInTheDocument();
    expect(screen.getByText('ID Octorate 12345')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verifica le licenze' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Riprendi e verifica' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Riferimento della richiesta a Octorate' }), { target: { value: ' TICKET-123 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva il riferimento' }));
    expect(await screen.findByText('Licenza da verificare')).toBeInTheDocument();
    expect(propertyPreparationApi.supplierReference).toHaveBeenCalledWith('batch', 'TICKET-123');
    expect(propertyPreparationApi.resume).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Verifica le licenze' }));
    expect(await screen.findByText(/Verifica richiesta/)).toBeInTheDocument();
    expect(screen.getByText('Licenza da verificare')).toBeInTheDocument();
    expect(screen.queryByText('Pronto per collegare i portali')).not.toBeInTheDocument();
    close();

    rows = rows.map((row) => ({ ...row, errorCode: 'octorate_preparation_license_pending' }));
    const pending = renderPage();
    expect(await screen.findByText('Abilitazione non confermata')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Riferimento della richiesta a Octorate' })).toHaveValue('TICKET-123');
    pending.close();

    rows = rows.map((row) => ({ ...row, status: 'Ready', errorCode: null }));
    const ready = renderPage();
    expect(await screen.findByText('Pronto per collegare i portali')).toBeInTheDocument();
    expect(screen.getByText(/Controlla il collegamento e la sincronizzazione di ogni portale/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verifica le licenze' })).not.toBeInTheDocument();
    ready.close();
  });
});
