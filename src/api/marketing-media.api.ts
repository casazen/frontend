import axios from '@/lib/axios';
import { ApiClient } from './client';

export type MarketingMediaKind = 'upload' | 'promo' | 'place' | 'event';

export interface MarketingMediaItem {
  id: string;
  propertyId: string | null;
  kind: MarketingMediaKind;
  url: string;
  contentType: string;
  width: number;
  height: number;
  title: string | null;
  credit: string | null;
  license: string | null;
  sourceUrl: string | null;
  createdAt: string;
}

export interface MarketingLibrary {
  items: MarketingMediaItem[];
  brandColor: string;
}

export type PlacePhotoQuality = 'none' | 'valued' | 'quality' | 'featured';

export interface PlacePhoto {
  title: string;
  thumbnailUrl: string;
  imageUrl: string;
  quality: PlacePhotoQuality;
  width: number;
  height: number;
  credit: string;
  license: string;
  sourceUrl: string;
}

const library = '/campaigns/studio/library';
export const MEDIA_LIBRARY_QUERY_KEY = ['marketing-media-library'] as const;
export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;

export const marketingMediaApi = {
  list: () => ApiClient.get<MarketingLibrary>(library),
  upload: (file: Blob, kind: Exclude<MarketingMediaKind, 'place'>, options: { fileName?: string; title?: string; propertyId?: string | null } = {}) => {
    const data = new FormData();
    data.append('file', file, options.fileName ?? (file.type === 'image/png' ? 'image.png' : 'image.jpg'));
    data.append('kind', kind);
    if (options.title) data.append('title', options.title);
    if (options.propertyId) data.append('propertyId', options.propertyId);
    return ApiClient.post<MarketingMediaItem>(library, data, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 });
  },
  remove: (id: string) => ApiClient.delete<void>(`${library}/${id}`),
  // The graphic editor draws on a canvas, which cannot read an image of another origin: the bytes come through the API.
  image: async (url: string): Promise<Blob> => {
    const response = await axios.get<Blob>(`${library}/image`, { params: { url }, responseType: 'blob' });
    return response.data;
  },
  searchPlaces: (q: string) => ApiClient.get<PlacePhoto[]>(`${library}/places`, { q }, { timeout: 30000 }),
  importPlace: (title: string, propertyId?: string | null) =>
    ApiClient.post<MarketingMediaItem>(`${library}/places`, { title, propertyId: propertyId ?? null }, { timeout: 60000 }),
};
