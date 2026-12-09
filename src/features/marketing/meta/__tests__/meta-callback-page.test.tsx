import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { MetaLinkView, SocialStatus } from '@/api/marketing-social.api';
import i18n from '@/i18n/config';
import { META_CALLBACK_PATH } from '../meta-callback';
import { MetaCallbackPage } from '../meta-callback-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const STUDIO = '/app/short-rent/crm/campaigns?studio=asset-1';

const connected: SocialStatus = {
  configured: true,
  connected: true,
  canManage: true,
  checkedAt: null,
  accounts: [{ platform: 'facebook', displayName: 'Villa Sofia', username: null, profileUrl: null }],
  provider: 'meta',
  connectMode: 'redirect',
};

const done = (overrides: Partial<MetaLinkView> = {}): MetaLinkView => ({
  state: 'done',
  candidates: [],
  status: connected,
  publish: { outcome: 'publishing', post: null, error: null },
  returnPath: STUDIO,
  ...overrides,
});

function Destination() {
  const location = useLocation();
  return (
    <div data-testid="destination">
      {location.pathname}
      {location.search}|{JSON.stringify(location.state)}
    </div>
  );
}

function arrive(search: string) {
  window.history.replaceState(null, '', `${META_CALLBACK_PATH}${search}#_=_`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[META_CALLBACK_PATH]}>
        <Routes>
          <Route path={META_CALLBACK_PATH} element={<MetaCallbackPage />} />
          <Route path="*" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  sessionStorage.clear();
  await i18n.changeLanguage('it');
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('Meta callback page', () => {
  it('completes the login once, cleans the address and goes back to the content with the outcome', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue(done());
    arrive('?code=one-time-code&state=signed-state');

    const destination = await screen.findByTestId('destination');
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/meta/complete', { code: 'one-time-code', state: 'signed-state' });
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('');
    expect(destination).toHaveTextContent(STUDIO);
    expect(destination).toHaveTextContent('"metaPublish":{"outcome":"publishing"');
    expect(toast.success).toHaveBeenCalledWith('Pagina collegata: la pubblicazione è partita.');
  });

  it('asks once which Page to use when the host has several, then publishes', async () => {
    vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
      if (path === '/campaigns/social/meta/complete')
        return {
          state: 'pick',
          candidates: [
            { id: '501', name: 'Villa Sofia', link: null, instagramId: null, instagramUsername: 'villasofia' },
            { id: '502', name: 'Casa al Mare', link: null, instagramId: null, instagramUsername: null },
          ],
          status: null,
          publish: null,
          returnPath: null,
        } satisfies MetaLinkView;
      if (path === '/campaigns/social/meta/select') return done({ publish: { outcome: 'scheduled', post: null, error: null } });
      throw new Error(path);
    });
    arrive('?code=c&state=s');

    expect(await screen.findByTestId('meta-page-501')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Instagram @villasofia')).toBeVisible();
    fireEvent.click(screen.getByTestId('meta-page-502'));
    fireEvent.click(screen.getByTestId('meta-page-confirm'));

    expect(await screen.findByTestId('destination')).toHaveTextContent(STUDIO);
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/meta/select', { pageId: '502' });
    expect(toast.success).toHaveBeenCalledWith('Pagina collegata: il post è programmato.');
  });

  it('says the login was cancelled without calling the backend, and goes back to the content', async () => {
    sessionStorage.setItem('casazen.meta.returnTo', STUDIO);
    arrive('?error=access_denied&error_reason=user_denied');

    expect(await screen.findByTestId('meta-callback-refused')).toHaveTextContent('nessun post è stato pubblicato');
    expect(ApiClient.post).not.toHaveBeenCalled();
    expect(ApiClient.get).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('meta-callback-back'));
    expect(await screen.findByTestId('destination')).toHaveTextContent(STUDIO);
  });

  it('asks the backend where the link stands on a reload, without sending the code again', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ state: 'none', candidates: [], status: null, publish: null, returnPath: null } satisfies MetaLinkView);
    arrive('');

    expect(await screen.findByTestId('meta-callback-expired')).toBeVisible();
    expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/social/meta/session');
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('never follows a return address outside the web app', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue(done({ returnPath: 'https://evil.example/app', publish: null }));
    arrive('?code=c&state=s');

    expect(await screen.findByTestId('destination')).toHaveTextContent('/app/short-rent/crm/campaigns|');
    expect(toast.success).toHaveBeenCalledWith('Pagina Facebook collegata.');
  });

  it('shows the problem when the backend refuses the code', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(new Error('boom'));
    arrive('?code=c&state=s');
    expect(await screen.findByTestId('meta-callback-error')).toBeVisible();
  });
});
