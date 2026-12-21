import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { GuestSupplierOperations } from '../guest-supplier-operations';

it('keeps private offers visible and shows the fixed CasaZen commission before adding a marketplace service', async () => {
  await i18n.changeLanguage('it');
  const endpoint = '/properties/casa-1/guest-supplier-orders';
  const get = vi.spyOn(ApiClient, 'get').mockImplementation(async (url) => {
    if (url.endsWith('/catalog')) {
      return [{ id: 'transfer', name: 'Transfer', supplier: 'Mario', orgId: 'mario', priceFromCents: 5000, fixedGuestPrice: true, hostOrigin: true, commissionBasisPoints: 400 }];
    }
    if (url.endsWith('/marketplace')) {
      return {
        suppliers: [],
        services: [{ id: 'tour', name: 'Tour in barca', category: 'tour', supplierOrgId: 'lago', supplierName: 'Lago', supplierLogoUrl: null,
          description: null, photoUrl: null, priceFromCents: 6500, priceOnQuote: false, durationMinutes: null, purchaseCount: 0, rankingScore: null,
          commissionBasisPoints: 1250, configured: true, enabled: false }],
      };
    }
    return {
      offers: [{ id: 'offer', serviceId: 'transfer', serviceName: 'Transfer', supplierName: 'Mario',
        hostOrigin: true, accepted: true, enabled: true, commissionBasisPoints: 400, version: 1 }],
      orders: [],
    };
  });
  const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}><GuestSupplierOperations scope={{ role: 'host', propertyId: 'casa-1' }} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Gestisci' }));
    const visibility = await screen.findByRole('checkbox', { name: 'Esponi nel portale' });
    expect(screen.getByRole('spinbutton')).toHaveValue(4);
    fireEvent.click(visibility);
    fireEvent.click(screen.getByRole('button', { name: 'Salva servizio' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(endpoint + '/offers/transfer', { commissionBasisPoints: 400, enabled: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Marketplace CasaZen' }));
    expect(screen.queryByText('Transfer')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cerca altri servizi o fornitori'), { target: { value: 'tour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    await screen.findByText('Commissione CasaZen: 12.5%');
    expect(get).toHaveBeenCalledWith(endpoint + '/marketplace', { search: 'tour' }, expect.anything());
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Attiva' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(endpoint + '/offers/tour', { commissionBasisPoints: 1250, enabled: true }));
  } finally {
    get.mockRestore();
    put.mockRestore();
    client.clear();
  }
});

it('lets the host expose an authorized service at the configured commission', async () => {
  await i18n.changeLanguage('it');
  const endpoint = '/properties/casa-1/guest-supplier-orders';
  const get = vi.spyOn(ApiClient, 'get').mockImplementation(async (url) => url.endsWith('/catalog') ? [
    { id: 'transfer', name: 'Transfer', orgId: 'mario', supplier: 'Mario', priceFromCents: 5000, fixedGuestPrice: true, hostOrigin: true, commissionBasisPoints: 0 },
    { id: 'tour', name: 'Tour', orgId: 'mario', supplier: 'Mario', priceFromCents: 5000, fixedGuestPrice: true, hostOrigin: true, commissionBasisPoints: 0 },
    { id: 'dinner', name: 'Cena', orgId: 'anna', supplier: 'Anna', priceFromCents: 5000, fixedGuestPrice: true, hostOrigin: true, commissionBasisPoints: 0 },
  ] : { offers: [], orders: [] });
  const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
  const client = new QueryClient();
  try {
    render(<QueryClientProvider client={client}><GuestSupplierOperations scope={{ role: 'host', propertyId: 'casa-1' }} /></QueryClientProvider>);
    const transfer = await screen.findByRole('article', { name: 'Transfer' });
    expect(within(transfer).getByText('Mario')).toBeVisible();
    expect(get).toHaveBeenCalledWith(endpoint + '/catalog', { origin: 'host' }, expect.anything());
    fireEvent.click(within(transfer).getByRole('button', { name: 'Configura' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '7.25' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salva servizio' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(endpoint + '/offers/transfer', { commissionBasisPoints: 725, enabled: true }));
    fireEvent.change(screen.getByLabelText('Cerca altri servizi o fornitori'), { target: { value: 'cena' } });
    expect(screen.getByRole('article', { name: 'Cena' })).toBeVisible();
    expect(screen.queryByRole('article', { name: 'Transfer' })).not.toBeInTheDocument();
  } finally {
    get.mockRestore();
    put.mockRestore();
    client.clear();
  }
});

it('lets staff request a partial refund on a marketplace order and keeps the pending decision read-only', async () => {
  await i18n.changeLanguage('it');
  const order = {
    id: 'ord-1', serviceName: 'Transfer', supplierName: 'Lago', stripeSandbox: true, requestedFor: '2026-11-25',
    state: 'Disputed', totalCents: 1100, refundCents: 0, hostOrigin: false, refundStatus: null as string | null,
    documentPlan: { sellerOrgId: 'supplier', guestGrossCents: 1100, guestRefundCents: 0,
      commission: { issuerRole: 'platform', issuerOrgId: null, debtorOrgId: 'supplier', grossCents: 100, refundedCents: 0 } },
  };
  const get = vi.spyOn(ApiClient, 'get').mockImplementation(async () => [{ ...order }]);
  const post = vi.spyOn(ApiClient, 'post').mockImplementation(async () => {
    order.refundStatus = 'processing';
    return {};
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    render(<QueryClientProvider client={client}><GuestSupplierOperations scope={{ role: 'admin' }} /></QueryClientProvider>);
    fireEvent.click(await screen.findByText('Prospetto documenti di test'));
    expect(screen.getByText('Vendita di Lago all’ospite, prezzo complessivo')).toBeVisible();
    expect(screen.getByText('Commissione di CasaZen a carico di Lago, inclusa nel prezzo')).toBeVisible();
    fireEvent.change(await screen.findByRole('spinbutton'), { target: { value: '5.50' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Servizio parziale' } });
    fireEvent.click(screen.getByRole('button', { name: 'Risolvi controversia' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/admin/guest-supplier-orders/ord-1/resolve', {
      refundCents: 550, text: 'Servizio parziale',
    }));
    expect(await screen.findByText(/Rimborso in elaborazione/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Risolvi controversia' })).not.toBeInTheDocument();
  } finally {
    get.mockRestore();
    post.mockRestore();
    client.clear();
  }
});

it('opens the invitation in a dialog and submits optional identifiers only on the last step', async () => {
  await i18n.changeLanguage('it');
  const get = vi.spyOn(ApiClient, 'get').mockImplementation(async url => url.endsWith('/catalog') ? [] : { offers: [], orders: [] });
  const post = vi.spyOn(ApiClient, 'post').mockResolvedValue({});
  const client = new QueryClient();
  try {
    render(<QueryClientProvider client={client}><GuestSupplierOperations scope={{ role: 'host', propertyId: 'casa-1' }} /></QueryClientProvider>);
    const open = await screen.findByRole('button', { name: 'Aggiungi un nuovo fornitore' });
    expect(screen.queryByLabelText('Email fornitore')).not.toBeInTheDocument();
    fireEvent.click(open);
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Email fornitore'), { target: { value: 'sample@example.test' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Continua' }));
    fireEvent.change(dialog.getByLabelText('Partita IVA'), { target: { value: ' TEST123 ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Indietro' }));
    expect(dialog.getByLabelText('Email fornitore')).toHaveValue('sample@example.test');
    fireEvent.click(dialog.getByRole('button', { name: 'Continua' }));
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Invia invito' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledWith('/properties/casa-1/guest-supplier-orders/invite', { email: 'sample@example.test', vatNumber: 'TEST123' });
  } finally {
    get.mockRestore();
    post.mockRestore();
    client.clear();
  }
});
