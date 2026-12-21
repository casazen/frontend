import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { MarketingMediaItem } from '@/api/marketing-media.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { MediaPicker } from '../media-picker';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ON = { ...DEFAULT_FEATURE_FLAGS, marketingMediaLibrary: true };
const HOME_PHOTOS = ['https://img.example/villa-1.jpg', 'https://img.example/villa-2.jpg'];
const BRAND_COVER = 'https://img.example/brand-cover.jpg';

function item(overrides: Partial<MarketingMediaItem>): MarketingMediaItem {
  return {
    id: 'media-1',
    propertyId: null,
    kind: 'upload',
    url: 'https://storage.example/orgs/o/marketing/media/upload-1.png',
    contentType: 'image/png',
    width: 800,
    height: 600,
    title: 'Piscina',
    credit: null,
    license: null,
    sourceUrl: null,
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

let library: MarketingMediaItem[];

function Host({ onToggle, noHome = false }: { onToggle?: (url: string) => void; noHome?: boolean }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <MediaPicker
      homePhotos={noHome ? [BRAND_COVER] : HOME_PHOTOS}
      homePhotosLoading={false}
      selected={selected}
      propertyId={noHome ? null : 'house'}
      noHome={noHome}
      onToggle={(url) => {
        onToggle?.(url);
        setSelected((current) => (current.includes(url) ? current.filter((entry) => entry !== url) : [...current, url]));
      }}
    />
  );
}

function view(flags = ON, onToggle?: (url: string) => void, noHome = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
      <QueryClientProvider client={client}>
        <Host onToggle={onToggle} noHome={noHome} />
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  library = [item({})];
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/library') return { items: library, brandColor: '#225577' };
    if (path === '/campaigns/studio/library/places') {
      return [
        {
          title: 'File:Lucca mura.jpg',
          thumbnailUrl: 'https://upload.wikimedia.org/thumb/lucca.jpg',
          imageUrl: 'https://upload.wikimedia.org/lucca.jpg',
          quality: 'featured',
          width: 4000,
          height: 2667,
          credit: 'Mario Rossi / Wikimedia Commons',
          license: 'CC BY-SA 4.0',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lucca_mura.jpg',
        },
      ];
    }
    throw new Error(path);
  });
});

describe('media picker', () => {
  it('opens on the host\'s own images for a content of no home, never on photos of the homes', async () => {
    view(ON, undefined, true);

    expect(await screen.findByTestId('media-library')).toBeVisible();
    expect(screen.queryByTestId('media-tab-homes')).toBeNull();
    expect(screen.getByTestId('media-tab-brand')).toBeVisible();
    for (const url of HOME_PHOTOS) expect(document.querySelector(`img[src="${url}"]`)).toBeNull();
    expect(await screen.findByRole('button', { name: 'Piscina' })).toBeVisible();
  });

  it('shows only the photos of the homes while the library is off', () => {
    view(DEFAULT_FEATURE_FLAGS);

    expect(screen.queryByTestId('media-picker')).toBeNull();
    expect(screen.getByRole('button', { name: 'Foto 1' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Foto 2' })).toBeVisible();
    expect(ApiClient.get).not.toHaveBeenCalled();
  });

  it('lets the host pick an image of the library and upload a new one', async () => {
    const uploaded = item({ id: 'media-2', url: 'https://storage.example/orgs/o/marketing/media/upload-2.jpg', title: 'Terrazza.jpg' });
    vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/library') {
        library = [...library, uploaded];
        return uploaded;
      }
      throw new Error(path);
    });
    const onToggle = vi.fn();
    view(ON, onToggle);

    fireEvent.click(screen.getByTestId('media-tab-library'));
    fireEvent.click(await screen.findByRole('button', { name: 'Piscina' }));
    expect(onToggle).toHaveBeenCalledWith(library[0].url);

    const file = new File(['x'], 'Terrazza.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('media-upload-input'), { target: { files: [file] } });

    await waitFor(() => expect(onToggle).toHaveBeenCalledWith(uploaded.url));
    const [, form] = vi.mocked(ApiClient.post).mock.calls[0];
    expect((form as FormData).get('kind')).toBe('upload');
    expect((form as FormData).get('propertyId')).toBe('house');
    expect(await screen.findByRole('button', { name: 'Terrazza.jpg' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('refuses a file that is not a JPEG or a PNG before sending it', async () => {
    view();

    fireEvent.click(screen.getByTestId('media-tab-library'));
    await screen.findByRole('button', { name: 'Piscina' });
    fireEvent.change(screen.getByTestId('media-upload-input'), { target: { files: [new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })] } });

    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('finds a photo of the place with its credit and adds it to the content', async () => {
    const imported = item({ id: 'media-3', kind: 'place', url: 'https://storage.example/place-3.jpg', title: 'File:Lucca mura.jpg', credit: 'Mario Rossi / Wikimedia Commons', license: 'CC BY-SA 4.0' });
    vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/library/places') {
        library = [...library, imported];
        return imported;
      }
      throw new Error(path);
    });
    const onToggle = vi.fn();
    view(ON, onToggle);

    fireEvent.click(screen.getByTestId('media-tab-place'));
    fireEvent.change(screen.getByTestId('place-query'), { target: { value: 'Lucca mura' } });
    fireEvent.click(screen.getByTestId('place-search'));

    const result = await screen.findByText(/Mario Rossi \/ Wikimedia Commons · CC BY-SA 4.0/);
    expect(within(result).getByRole('link', { name: /Fonte/ })).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Lucca_mura.jpg');
    expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/studio/library/places', { q: 'Lucca mura' }, expect.anything());
    expect(screen.getByTestId('place-resolution')).toHaveTextContent('4K');
    expect(screen.getByTestId('place-resolution')).toHaveAttribute('title', '4000 × 2667 pixel');
    expect(screen.getByText('Immagine in vetrina')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Usa la foto Lucca mura.jpg' }));

    await waitFor(() => expect(onToggle).toHaveBeenCalledWith(imported.url));
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/library/places', { title: 'File:Lucca mura.jpg', propertyId: 'house' }, expect.anything());
    expect(await screen.findByText('Mario Rossi / Wikimedia Commons · CC BY-SA 4.0')).toBeVisible();
  });

  it('draws a promo graphic in the brand colour and saves it as a JPEG of the library', async () => {
    const fills: string[] = [];
    const context = {
      clearRect: vi.fn(),
      fillRect: vi.fn(function (this: { fillStyle: string }) {
        fills.push(this.fillStyle);
      }),
      fillText: vi.fn(),
      drawImage: vi.fn(),
      measureText: vi.fn((value: string) => ({ width: value.length * 10 })),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      font: '',
      textAlign: '',
      textBaseline: '',
    };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (callback: BlobCallback) {
      callback(new Blob(['jpeg'], { type: 'image/jpeg' }));
    });
    const promo = item({ id: 'media-4', kind: 'promo', url: 'https://storage.example/promo-4.jpg', title: '-20%' });
    vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
      if (path === '/campaigns/studio/library') {
        library = [...library, promo];
        return promo;
      }
      throw new Error(path);
    });
    const onToggle = vi.fn();
    try {
      view(ON, onToggle);
      fireEvent.click(screen.getByTestId('media-tab-create'));
      await waitFor(() => expect(fills).toContain('#225577'));
      expect(screen.getByTestId('promo-headline')).toHaveValue('-20%');

      fireEvent.click(screen.getByTestId('promo-format-square'));
      fireEvent.click(screen.getByTestId('promo-save'));

      await waitFor(() => expect(onToggle).toHaveBeenCalledWith(promo.url));
      const [, form] = vi.mocked(ApiClient.post).mock.calls[0];
      expect((form as FormData).get('kind')).toBe('promo');
      expect(((form as FormData).get('file') as File).type).toBe('image/jpeg');
      expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1080, 1080);
    } finally {
      getContext.mockRestore();
      toBlob.mockRestore();
    }
  });
});
