import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { GeneratedContent } from '@/api/marketing-studio.api';
import i18n from '@/i18n/config';
import { ContentStudioDialog } from '../content-studio';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const stored: GeneratedContent = {
  id: 'asset-1',
  subject: 'Vendemmia a Villa Sofia',
  body: 'Ciao!',
  propertyId: 'house',
  segmentId: null,
  channel: 'instagram',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 1,
  content: { headline: 'Vendemmia', preheader: '', body: 'Ciao!', hashtags: [], callToAction: '', mediaUrls: [], html: null },
};

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => (path === '/campaigns/studio/assets' ? [stored] : []));
});

describe('content studio dialog layout', () => {
  it('keeps the title fixed on top and the save bar under the scrolling fields, never over them', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <ContentStudioDialog assetId="asset-1" onOpenChange={vi.fn()} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    const bar = await screen.findByTestId('studio-save-bar');
    const scroll = screen.getByTestId('studio-scroll');
    const dialog = screen.getByTestId('studio-dialog');

    expect(dialog).toHaveClass('overflow-hidden', 'flex-col');
    expect(dialog).not.toHaveClass('overflow-y-auto');
    expect(scroll).toHaveClass('overflow-y-auto', 'flex-1');
    expect(scroll).not.toContainElement(bar);
    expect(bar).not.toHaveClass('sticky');
    expect(bar).toHaveClass('shrink-0');
    expect(scroll.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('heading', { name: /studio/i }).closest('[data-testid="studio-scroll"]')).toBeNull();
  });
});
