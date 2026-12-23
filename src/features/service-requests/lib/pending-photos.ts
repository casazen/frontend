import type { TFunction } from 'i18next';
import { addRequestPhoto } from '@/api/service-requests.api';

export const REQUEST_PHOTO_MAX = 5;
export const REQUEST_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const REQUEST_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const CAPTION_MAX = 60;

export interface PendingPhoto {
  key: string;
  file: File;
  caption: string | null;
}

// Names given by phones and chats say nothing about the picture: those photos go without a caption.
const DEVICE_NAME = /^(img|image|immagine|dscn?|pxl|photo|foto|screenshot|schermata|whatsapp|scan|signal)\b/i;

export function captionOf(fileName: string): string | null {
  const name = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const letters = name.match(/\p{L}/gu)?.length ?? 0;
  const digits = name.match(/\d/g)?.length ?? 0;
  if (letters < 3 || digits > 3 || DEVICE_NAME.test(name)) return null;
  return name.slice(0, CAPTION_MAX).trim();
}

let counter = 0;

export function sortRequestPhotos(files: readonly File[], room: number, t: TFunction): { accepted: PendingPhoto[]; problems: string[] } {
  const accepted: PendingPhoto[] = [];
  const problems: string[] = [];
  for (const file of files) {
    const problem = !(REQUEST_PHOTO_TYPES as readonly string[]).includes(file.type) ? 'type' : file.size > REQUEST_PHOTO_MAX_BYTES ? 'size' : accepted.length >= room ? 'full' : null;
    if (problem) {
      problems.push(t(`requestPhotos.problem.${problem}`, { name: file.name, max: REQUEST_PHOTO_MAX }));
      continue;
    }
    counter += 1;
    accepted.push({ key: `request-photo-${counter}`, file, caption: captionOf(file.name) });
  }
  return { accepted, problems };
}

/** Sends the photos one at a time, as the server takes them, and gives back the ones that did not go. */
export async function sendRequestPhotos(requestId: string, side: 'host' | 'supplier', photos: readonly PendingPhoto[]): Promise<PendingPhoto[]> {
  const left: PendingPhoto[] = [];
  for (const photo of photos) {
    try {
      await addRequestPhoto(requestId, side, photo.file, photo.caption);
    } catch {
      left.push(photo);
    }
  }
  return left;
}
