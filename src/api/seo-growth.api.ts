import { ApiClient } from './client';

interface SitemapCounts {
  candidates: number; ineligible: number; ownDomain: number; duplicate: number; overLimit: number; emitted: number;
}
interface Period {
  sourceUrl?: string; sourceAuthority?: string; sourceRetrievedAt?: string; effectiveFrom: string; effectiveTo?: string;
  seasonStart?: string; seasonEnd?: string; minimumAge: number; maxNights?: number; accommodationCategory?: string;
}
interface Review {
  id: string; path: string; comune: string; reason: string; end?: string; reviewer?: string; reviewed?: string;
  rates: Period[]; counselRequired: boolean;
}
interface Bing {
  state: string; attempt?: string; updated?: string; notification: string; accepted: number;
  pages: { path: string; date?: string; clicks?: number; impressions?: number }[];
  crawl: { date?: string; crawled?: number; errors?: number; clientErrors?: number; serverErrors?: number; blocked?: number }[];
  issues: { path: string; httpCode?: number; issues?: number }[];
}
interface Actions {
  days: number; from: string; to: string; retention: number; confirmed?: number;
  rows: { path: string; group: string; source: string; guides: number; demos: number; invites: number }[];
}
export const SeoGrowthApi = {
  actions: (days: number) => ApiClient.get<Actions>('/admin/seo/actions', { days }),
  reviews: () => ApiClient.get<Review[]>('/admin/seo/review-schedule'),
  sitemaps: () => ApiClient.get<Record<'book' | 'supplier', SitemapCounts | null>>('/admin/seo/sitemaps'),
  bing: () => ApiClient.get<Bing>('/admin/seo/bing'),
};
