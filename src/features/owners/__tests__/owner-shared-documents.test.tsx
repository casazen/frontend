import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerCollaborationApi } from '@/api/owner-collaboration.api';
import i18n from '@/i18n/config';
import { OwnerSharedDocuments } from '../components/owner-shared-documents';

const flags = vi.hoisted(() => ({ agencyTier: true, dashboardTodayCards: true }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags, isLoading: false }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true, contexts: [{ contextKey: 'account', roleKey: 'org_admin' }] }) }));
vi.mock('@/api/owner-collaboration.api', () => ({ ownerCollaborationApi: { listDocuments: vi.fn(), addVersion: vi.fn(), withdraw: vi.fn(), ask: vi.fn() } }));

const shared = (id: string, title: string, expiresOn: string | null, visible = true) => ({
  ownerName: 'Renzo TEST', visible, downloads: 0,
  document: {
    id, propertyOwnerId: 'o1', propertyId: null, title, expiresOn, expiryState: expiresOn ? 'expiring' : 'none', updatedAt: '2026-01-01T00:00:00Z',
    versions: [{ id: `${id}-1`, versionNumber: 1 }, { id: `${id}-2`, versionNumber: 2 }],
  },
});

const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><OwnerSharedDocuments ownerId="o1" /></MemoryRouter>
  </QueryClientProvider>,
);

describe('the documents shared with an owner', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    flags.dashboardTodayCards = true;
    vi.mocked(ownerCollaborationApi.listDocuments).mockReset().mockResolvedValue([
      shared('d1', 'Assicurazione', '2026-12-28'), shared('d2', 'Mandato', null), shared('d3', 'APE', null, false),
    ] as never);
  });

  it('opens the same panel of the Cruscotto on the document chosen', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rinnova Assicurazione' }));
    expect(await screen.findByRole('heading', { name: 'Rinnova: Assicurazione' })).toBeInTheDocument();
    expect(await screen.findByLabelText(/Scade il/)).toHaveValue('');
  });

  it('does not offer to renew what was withdrawn', async () => {
    show();
    expect(await screen.findByText('Ritirato')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rinnova APE' })).not.toBeInTheDocument();
  });

  it('asks and shows nothing with the flag off', () => {
    flags.dashboardTodayCards = false;
    const { container } = show();
    expect(container).toBeEmptyDOMElement();
    expect(ownerCollaborationApi.listDocuments).not.toHaveBeenCalled();
  });
});
