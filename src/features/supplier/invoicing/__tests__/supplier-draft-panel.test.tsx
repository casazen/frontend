import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { SupplierDraftDialog } from '../supplier-draft-dialog';

function renderDraft(layout: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, supplierPortalLayout: layout }, isLoading: false }}>
          <SupplierDraftDialog target={{}} issuer="Pulizie Lario Test" regime="RF01" onClose={vi.fn()} onIssued={vi.fn()} />
        </FeatureFlagsContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SupplierDraftDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('SupplierDraftDialog_PortalLayout_OpensTheNewInvoiceInASidePanel', async () => {
    renderDraft(true);

    const panel = await screen.findByTestId('supplier-draft-panel');
    expect(panel).toHaveAttribute('data-sheet-side', 'right');
    expect(screen.getByRole('dialog', { name: i18n.t('admin.draft.new') })).toBe(panel);
  });

  it('SupplierDraftDialog_LayoutOff_KeepsTheDialog', async () => {
    renderDraft(false);

    expect(await screen.findByRole('dialog', { name: i18n.t('admin.draft.new') })).toBeInTheDocument();
    expect(screen.queryByTestId('supplier-draft-panel')).not.toBeInTheDocument();
  });
});
