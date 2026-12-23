import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { addRequestPhoto } from '@/api/service-requests.api';
import { captionOf, REQUEST_PHOTO_MAX, sendRequestPhotos, type PendingPhoto } from '../pending-photos';
import { RequestPhotosField } from '../request-photos-field';
import { AddRequestPhotos } from '../add-request-photos';

vi.mock('@/api/service-requests.api', async (original) => ({ ...(await original<object>()), addRequestPhoto: vi.fn() }));

const photo = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });

function Harness({ drop }: { drop?: boolean }) {
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  return <RequestPhotosField photos={photos} onChange={setPhotos} hint="Fino a 5 foto" drop={drop} />;
}
const pick = (...files: File[]) => fireEvent.change(screen.getByTestId('request-photos-input'), { target: { files } });

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe('captionOf', () => {
  it.each([
    ['Sotto_il-lavello.jpg', 'Sotto il lavello'],
    ['IMG_2041.JPG', null],
    ['WhatsApp Image 2026-12-18.jpeg', null],
    ['20261218_101500.jpg', null],
  ])('%s is captioned %s', (name, caption) => {
    expect(captionOf(name)).toBe(caption);
  });
});

describe('RequestPhotosField', () => {
  it('is optional, shows what was chosen and lets it be taken away', () => {
    render(<Harness />);
    expect(screen.getByRole('group', { name: 'Foto facoltative' })).toBeInTheDocument();

    pick(photo('rubinetto.jpg'));
    expect(screen.getByText('rubinetto')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Togli la foto: rubinetto' }));
    expect(screen.queryByText('rubinetto')).not.toBeInTheDocument();
  });

  it('refuses the wrong format and stops at the most a side can add', () => {
    render(<Harness />);
    pick(photo('preventivo.pdf', 'application/pdf'), ...['uno', 'due', 'tre', 'quattro', 'cinque', 'sei'].map((name) => photo(`foto ${name}.jpg`)));

    expect(screen.getAllByRole('listitem').filter((item) => item.querySelector('button[aria-label]'))).toHaveLength(REQUEST_PHOTO_MAX);
    expect(screen.getByRole('alert')).toHaveTextContent('preventivo.pdf: usa una foto JPEG, PNG o WebP.');
    expect(screen.getByRole('alert')).toHaveTextContent('puoi aggiungere al massimo 5 foto');
    expect(screen.queryByTestId('request-photos-add')).not.toBeInTheDocument();
  });

  it('takes the photos dropped on it', () => {
    render(<Harness drop />);
    fireEvent.drop(screen.getByTestId('request-photos-input-button'), { dataTransfer: { files: [photo('caldaia.png', 'image/png')] } });
    expect(screen.getByText('caldaia')).toBeInTheDocument();
  });
});

describe('sendRequestPhotos', () => {
  it('sends them one at a time and gives back only the ones that did not go', async () => {
    const photos = ['a', 'b', 'c'].map((key) => ({ key, file: photo(`${key}.jpg`), caption: null }));
    vi.mocked(addRequestPhoto).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);

    expect(await sendRequestPhotos('sr-1', 'supplier', photos)).toEqual([photos[1]]);
    expect(addRequestPhoto).toHaveBeenCalledTimes(3);
    expect(addRequestPhoto).toHaveBeenLastCalledWith('sr-1', 'supplier', photos[2].file, null);
  });
});

describe('AddRequestPhotos', () => {
  it('sends the photos to the request already made, up to the ones that still fit, and reads it again', async () => {
    const client = new QueryClient();
    const read = vi.spyOn(client, 'invalidateQueries');
    render(
      <QueryClientProvider client={client}>
        <AddRequestPhotos requestId="r-1" sent={REQUEST_PHOTO_MAX - 1} />
      </QueryClientProvider>,
    );
    const file = photo('rubinetto.jpg');
    fireEvent.change(screen.getByTestId('request-photos-later-input'), { target: { files: [file, photo('sifone.jpg')] } });

    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(vi.mocked(addRequestPhoto).mock.calls).toEqual([['r-1', 'host', file, 'rubinetto']]);
  });
});
