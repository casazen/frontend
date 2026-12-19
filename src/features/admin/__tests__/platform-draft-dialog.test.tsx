import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import type { PlatformDraft, PlatformDraftView } from '@/api/platform-issuance.api';
import i18n from '@/i18n/config';
import { PlatformDraftDialog } from '../components/platform-draft-dialog';

const api = vi.hoisted(() => ({ draft: vi.fn(), preview: vi.fn(), save: vi.fn(), issue: vi.fn() }));
const list = vi.hoisted(() => vi.fn());
vi.mock('@/api/platform-issuance.api', () => ({ PlatformIssuanceApi: api }));
vi.mock('@/api/admin-workspaces.api', () => ({ getAdminWorkspaces: list }));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

const draft: PlatformDraft = {
  id: 'doc-1', orgId: 'company', version: 'v1', creditForId: null, stamp: 0, date: '2025-07-14',
  taxReviewNote: '', reconciled: false,
  recipient: { name: 'Cliente test', vat: '', fiscalCode: '', country: 'IT', street: '', civic: '', postal: '', city: '', province: '', code: '', pec: '' },
  lines: [{ description: 'Servizi di prova', quantity: 1, unitPrice: 100, vatRate: 22, nature: '' }],
};
const view: PlatformDraftView = {
  draft, kind: 'subscription', orgName: 'Cliente test', origin: 'ref-1', taxReviewReason: null, requiresReconciliation: false,
  currency: 'EUR', net: 100, vat: 22, total: 122, expectedTotal: 122, errors: [], previewXml: '<FatturaElettronica />',
  previewHash: 'checked', canIssue: true, sandbox: true, fiscalNumber: null,
};

function open(initial: PlatformDraftView = view, props: { invoiceId?: string; creditForId?: string } = { invoiceId: draft.id }) {
  const close = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  api.draft.mockResolvedValue(initial);
  api.save.mockImplementation(async (values: PlatformDraft) => ({ ...initial, draft: { ...values, version: 'saved' } }));
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}><PlatformDraftDialog {...props} onClose={close} /></QueryClientProvider>
    </MemoryRouter>,
  );
  return close;
}

const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

describe('PlatformDraftDialog', { timeout: 20_000 }, () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
  });

  it('requires an explicit workspace before preparing a new invoice and keeps unsaved changes on cancel', async () => {
    list.mockResolvedValue({ items: [{ id: 'company', name: 'Cliente test', slug: 'cliente' }], totalCount: 1 });
    const close = open({ ...view, kind: 'manual' }, {});
    expect(api.draft).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: /Cliente test/ }));
    fireEvent.change(await screen.findByLabelText('Partita IVA'), { target: { value: 'it123' } });
    expect(api.draft).toHaveBeenCalledWith({ orgId: 'company' });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await click('Continua a modificare');
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Partita IVA')).toHaveValue('IT123');
    await click('Salva bozza');
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(api.save.mock.calls[0][0].recipient.vat).toBe('IT123');
    expect(api.issue).not.toHaveBeenCalled();
  });

  it('requires external reconciliation before saving, then requires explicit confirmation of the exact saved version', async () => {
    const close = open({ ...view, requiresReconciliation: true });
    const check = await screen.findByRole('checkbox', { name: /Ho verificato che/ });
    expect(screen.queryByRole('button', { name: 'Salva bozza' })).not.toBeInTheDocument();
    fireEvent.click(check);
    await click('Continua');
    await click('Salva e verifica');
    const simulate = await screen.findByRole('button', { name: 'Simula invio' });
    expect(api.save).toHaveBeenCalledWith(expect.objectContaining({ reconciled: true }));
    expect(simulate).toBeDisabled();
    expect(api.issue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Ho verificato la bozza/ }));
    fireEvent.click(simulate);
    await waitFor(() => expect(api.issue).toHaveBeenCalledWith({ id: draft.id, version: 'saved', previewHash: 'checked', confirm: true }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });

  it('leaves an unchecked payment in the external flow and previews without creating a draft', async () => {
    const initial = { ...view, requiresReconciliation: true };
    api.preview.mockResolvedValue({ ...initial, canIssue: false, errors: ['duplicate_check'] });
    open(initial);
    await click('Continua');
    await click('Anteprima');
    expect(await screen.findByRole('button', { name: 'Correggi dati cliente' })).toBeVisible();
    expect(api.preview).toHaveBeenCalledOnce();
    expect(api.save).not.toHaveBeenCalled();
    expect(api.issue).not.toHaveBeenCalled();
  });

  it('keeps the assigned date on corrections and requires a new review after editing a saved preview', async () => {
    open({ ...view, fiscalNumber: 'CZ/2026/0001' });
    await click('Continua');
    expect(screen.getByLabelText('Data documento')).toHaveAttribute('readonly');
    await click('Salva e verifica');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Ho verificato la bozza/ }));
    await click('Indietro');
    fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'Riga corretta' } });
    await click('Salva e verifica');
    expect(await screen.findByRole('button', { name: 'Simula invio' })).toBeDisabled();
    expect(api.save.mock.calls[1][0].version).toBe('saved');
    expect(api.issue).not.toHaveBeenCalled();
  });

  it('blocks submission without an active channel, while showing the preview and a link to Settings', async () => {
    open({ ...view, canIssue: false, errors: ['channel_unavailable'] });
    await click('Continua');
    await click('Salva e verifica');
    expect(await screen.findByRole('link', { name: 'Apri Impostazioni' })).toHaveAttribute('href', '/app/admin/settings/invoicing');
    expect(screen.getByText('Mostra anteprima XML')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Simula invio' })).not.toBeInTheDocument();
    expect(api.issue).not.toHaveBeenCalled();
  });

  it('checks decimal precision before saving and captures the VAT note and nature for zero-rated items', async () => {
    open({ ...view, taxReviewReason: 'not_collecting' });
    await click('Continua');
    fireEvent.change(screen.getByLabelText('Esito della verifica fiscale'), { target: { value: 'Verifica di prova' } });
    fireEvent.change(screen.getByLabelText('Prezzo unitario netto'), { target: { value: '1,2.50' } });
    await click('Salva e verifica');
    expect(api.save).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Prezzo unitario netto')).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(screen.getByLabelText('Prezzo unitario netto'), { target: { value: '12,50' } });
    fireEvent.change(screen.getByLabelText('IVA (%)'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Natura IVA'), { target: { value: 'N1' } });
    await click('Salva e verifica');
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(expect.objectContaining({
      taxReviewNote: 'Verifica di prova', lines: [expect.objectContaining({ nature: 'N1', vatRate: 0, unitPrice: 12.5 })],
    })));
  });

  it('locks the original customer on a linked credit note and blocks duplicate approval after a timeout', async () => {
    api.issue.mockRejectedValue(new AxiosError('timeout', AxiosError.ETIMEDOUT));
    open({ ...view, draft: { ...draft, creditForId: 'original' }, kind: 'credit', sandbox: false }, { creditForId: 'original' });
    expect(await screen.findByLabelText('Partita IVA')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Codice destinatario')).not.toHaveAttribute('readonly');
    expect(api.draft).toHaveBeenCalledWith({ creditForId: 'original' });
    await click('Continua');
    await click('Salva e verifica');
    fireEvent.click(await screen.findByRole('checkbox', { name: /autorizzo l’emissione/ }));
    await click('Emetti e invia allo SDI');
    expect(await screen.findByText(/Lo stato potrebbe essere cambiato/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Emetti e invia allo SDI' })).not.toBeInTheDocument();
    expect(api.issue).toHaveBeenCalledOnce();
  });
});
