import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { SocialStatus } from '@/api/marketing-social.api';
import i18n from '@/i18n/config';
import { SocialAccountsCard } from '../social-accounts-card';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let status: SocialStatus;

const connected = (overrides: Partial<SocialStatus> = {}): SocialStatus => ({
  configured: true,
  connected: true,
  canManage: true,
  checkedAt: null,
  accounts: [
    { platform: 'facebook', displayName: 'Villa Sofia', username: null, profileUrl: 'https://www.facebook.com/villasofia' },
    { platform: 'instagram', displayName: 'Villa Sofia', username: 'villasofia', profileUrl: null },
  ],
  provider: 'meta',
  platforms: ['facebook', 'instagram'],
  connectMode: 'redirect',
  reconnectRequired: false,
  scheduledPosts: 0,
  lastError: null,
  ...overrides,
});

function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/short-rent/crm/social']}>
        <SocialAccountsCard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  status = connected();
  vi.mocked(ApiClient.get).mockImplementation(async () => status);
  vi.mocked(ApiClient.delete).mockImplementation(async () => {
    status = { ...status, connected: false, accounts: [], scheduledPosts: 0 };
    return undefined;
  });
});

describe('social accounts card', () => {
  it('shows the connected Page and Instagram account', async () => {
    view();
    expect(await screen.findByText('Pagina Villa Sofia')).toHaveAttribute('href', 'https://www.facebook.com/villasofia');
    expect(screen.getByText('Instagram @villasofia')).toBeVisible();
    expect(screen.queryByTestId('social-reconnect-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('facebook-account-note')).not.toBeInTheDocument();
  });

  it('warns about the scheduled posts, then deletes the connection on «Scollega Meta»', async () => {
    status = connected({ scheduledPosts: 2 });
    view();
    fireEvent.click(await screen.findByTestId('social-disconnect'));
    expect(await screen.findByTestId('social-disconnect-scheduled')).toHaveTextContent('Ci sono 2 post programmati');
    fireEvent.click(screen.getByTestId('social-disconnect-confirm'));

    await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith('/campaigns/social/connection'));
    expect(toast.success).toHaveBeenCalledWith('Pagina Facebook scollegata.');
    expect(await screen.findByTestId('social-connect')).toHaveTextContent('Collega Facebook');
    expect(screen.getByTestId('facebook-account-note')).toHaveTextContent('Facebook userà l\'account con cui sei collegato in questo browser');
  });

  it('asks to connect again after Facebook removed the app', async () => {
    status = connected({ connected: false, reconnectRequired: true, lastError: 'meta_deauthorized' });
    view();
    expect(await screen.findByTestId('social-reconnect-banner')).toHaveTextContent("L'app CasaZen è stata rimossa");
    expect(screen.getByTestId('social-disconnect')).toBeVisible();
    expect(screen.getByTestId('facebook-account-note')).toHaveTextContent('«Non sei tu?»');
  });

  it('leaves the connection to who manages the organization', async () => {
    status = connected({ canManage: false });
    view();
    expect(await screen.findByText(/Solo chi gestisce tutta l'organizzazione/)).toBeVisible();
    expect(screen.queryByTestId('social-disconnect')).not.toBeInTheDocument();
    expect(screen.queryByTestId('facebook-account-note')).not.toBeInTheDocument();
  });
});
