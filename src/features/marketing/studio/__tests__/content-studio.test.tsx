import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { GeneratedContent, MarketingCreative } from '@/api/marketing-studio.api';
import i18n from '@/i18n/config';
import { ContentStudio } from '../content-studio';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const content: MarketingCreative = {
  headline: 'La vendemmia ti aspetta',
  preheader: 'Tre notti tra i filari',
  body: 'Ciao! A settembre si raccoglie l’uva.',
  hashtags: [],
  callToAction: 'Prenota ora',
  mediaUrls: [],
  html: null,
};

const asset = (change: Partial<GeneratedContent> = {}): GeneratedContent => ({
  id: 'asset-1',
  subject: 'Vendemmia a Villa Sofia',
  body: content.body,
  propertyId: 'house',
  segmentId: 'group-1',
  channel: 'email',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 1,
  content,
  ...change,
});

function httpError(status: number, data?: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data, statusText: '', headers: {}, config });
}

let stored: GeneratedContent;

function view(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  stored = asset();
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/assets') return [stored];
    if (path === '/campaigns/studio/media') return ['https://img.example/villa.jpg'];
    if (path === '/campaigns/studio/assets/asset-1/revisions') {
      return [
        { number: 2, source: 'ai-refine', instruction: 'Più breve', subject: stored.subject, content, createdAt: '2026-12-02T10:00:00Z' },
        { number: 1, source: 'ai', instruction: null, subject: stored.subject, content, createdAt: '2026-12-01T10:00:00Z' },
      ];
    }
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/studio/assets/asset-1/email-preview') {
      const draft = data as { subject?: string };
      return { subject: draft.subject ?? stored.subject, preheader: content.preheader, html: `<h1>${draft.subject ?? stored.subject}</h1>` };
    }
    if (path === '/campaigns/studio/assets/asset-1/refine') {
      stored = asset({ subject: 'Vendemmia, ultimi posti', revision: 2, content: { ...content, body: 'Più breve.' }, body: 'Più breve.' });
      return stored;
    }
    throw new Error(path);
  });
});

describe('content studio', () => {
  it('shows the email exactly as the server renders it, in a sandboxed frame with the inbox row', async () => {
    view(<ContentStudio assetId="asset-1" propertyName="Villa Sofia" />);
    const frame = await screen.findByTestId('email-render-frame');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain('<h1>Vendemmia a Villa Sofia</h1>');
    expect(frame.getAttribute('srcdoc')).toContain('Content-Security-Policy');
    const inbox = screen.getByTestId('email-inbox-row');
    expect(within(inbox).getByText('Villa Sofia')).toBeVisible();
    expect(within(inbox).getByText('Tre notti tra i filari')).toBeVisible();
  });

  it('saves a manual edit as a new version, sending the version it started from', async () => {
    const onSaved = vi.fn();
    const onDirtyChange = vi.fn();
    vi.mocked(ApiClient.put).mockImplementation(async (_path: string, data?: unknown) => {
      const sent = data as { subject: string; content: MarketingCreative };
      stored = asset({ subject: sent.subject, content: sent.content, body: sent.content.body, revision: 2 });
      return stored;
    });
    view(<ContentStudio assetId="asset-1" onSaved={onSaved} onDirtyChange={onDirtyChange} />);

    fireEvent.change(await screen.findByTestId('studio-subject'), { target: { value: 'Settembre in vigna' } });
    expect(screen.getByTestId('studio-state')).toHaveTextContent('Modifiche non salvate');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByTestId('studio-save'));

    await waitFor(() => expect(screen.getByTestId('studio-state')).toHaveTextContent('Salvato · versione 2'));
    expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/studio/assets/asset-1/content', {
      subject: 'Settembre in vigna',
      content: expect.objectContaining({ headline: content.headline, body: content.body }),
      baseRevision: 1,
    });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Settembre in vigna', revision: 2 }));
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('asks the AI to change the current text, including edits not saved yet', async () => {
    view(<ContentStudio assetId="asset-1" />);
    fireEvent.change(await screen.findByTestId('studio-body'), { target: { value: 'Testo cambiato a mano.' } });
    fireEvent.click(screen.getByTestId('studio-section-ai'));
    fireEvent.change(screen.getByTestId('studio-instruction'), { target: { value: 'Rendilo più breve' } });
    fireEvent.click(screen.getByTestId('studio-refine'));

    await waitFor(() => expect(screen.getByTestId('studio-state')).toHaveTextContent('Salvato · versione 2'));
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/assets/asset-1/refine',
      { instruction: 'Rendilo più breve', subject: 'Vendemmia a Villa Sofia', content: expect.objectContaining({ body: 'Testo cambiato a mano.' }), baseRevision: 1 },
      expect.anything(),
    );
    expect(screen.getByTestId('studio-instruction')).toHaveValue('');
  });

  it('keeps the text and offers to reload when someone else saved a newer version', async () => {
    vi.mocked(ApiClient.put).mockRejectedValue(httpError(409, { code: 'marketing_asset_changed' }));
    view(<ContentStudio assetId="asset-1" />);
    fireEvent.change(await screen.findByTestId('studio-subject'), { target: { value: 'Il mio oggetto' } });
    fireEvent.click(screen.getByTestId('studio-save'));

    const reload = await screen.findByRole('button', { name: "Ricarica l'ultima versione" });
    expect(screen.getByTestId('studio-subject')).toHaveValue('Il mio oggetto');
    stored = asset({ subject: 'Salvato da un collega', revision: 3 });
    fireEvent.click(reload);
    await waitFor(() => expect(screen.getByTestId('studio-subject')).toHaveValue('Salvato da un collega'));
    expect(screen.getByTestId('studio-state')).toHaveTextContent('Salvato · versione 3');
  });

  it('lists the versions and puts back an earlier one', async () => {
    stored = asset({ revision: 2 });
    vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/assets/asset-1/revisions/1/restore') {
        stored = asset({ revision: 3, subject: 'Versione uno' });
        return stored;
      }
      if (path.endsWith('/email-preview')) return { subject: stored.subject, preheader: '', html: '<p>ok</p>' };
      throw new Error(path);
    });
    view(<ContentStudio assetId="asset-1" />);
    fireEvent.click(await screen.findByTestId('studio-section-history'));
    expect(await screen.findAllByTestId('studio-revision')).toHaveLength(2);
    expect(screen.getByText('“Più breve”')).toBeVisible();
    fireEvent.click(screen.getByTestId('studio-restore-1'));
    await waitFor(() => expect(screen.getByTestId('studio-state')).toHaveTextContent('Salvato · versione 3'));
  });

  it('previews a social post as the chosen network shows it', async () => {
    stored = asset({ channel: 'instagram', content: { ...content, hashtags: ['Chianti'], mediaUrls: [] } });
    view(<ContentStudio assetId="asset-1" propertyName="Villa Sofia" />);
    expect(await screen.findByTestId('social-preview-instagram')).toBeVisible();
    expect(screen.getByTestId('studio-issues')).toHaveTextContent(/foto/i);
    fireEvent.click(await screen.findByRole('button', { name: 'Foto 1' }));
    expect(screen.queryByTestId('studio-issues')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('studio-preview-linkedin'));
    expect(screen.getByTestId('social-preview-linkedin')).toBeVisible();
    expect(screen.queryByTestId('email-render-frame')).not.toBeInTheDocument();
  });

  it('opens a content missing from the list by its own link instead of calling it missing', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/assets') return [];
      if (path === '/campaigns/studio/assets/asset-1') return stored;
      if (path === '/campaigns/studio/media') return [];
      throw new Error(path);
    });
    view(<ContentStudio assetId="asset-1" />);
    expect(await screen.findByTestId('studio-subject')).toHaveValue('Vendemmia a Villa Sofia');
    expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/studio/assets/asset-1');
  });

  it('calls a content missing when its own link does not find it either', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/assets') return [];
      if (path === '/campaigns/studio/assets/asset-1') throw httpError(404);
      throw new Error(path);
    });
    view(<ContentStudio assetId="asset-1" />);
    expect(await screen.findByText(/Questo contenuto non c'è più/)).toBeInTheDocument();
  });
});
