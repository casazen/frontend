import { useQuery } from '@tanstack/react-query';
import { SeoGrowthApi } from '@/api/seo-growth.api';

export function useSeoGrowth(panel: string, days: number) {
  const options = { retry: false, gcTime: 0 } as const;
  return {
    actions: useQuery({ ...options, queryKey: ['admin-seo', 'actions', days], queryFn: () => SeoGrowthApi.actions(days), enabled: panel === 'actions' }),
    reviews: useQuery({ ...options, queryKey: ['admin-seo', 'reviews'], queryFn: SeoGrowthApi.reviews, enabled: panel === 'reviews' }),
    sitemaps: useQuery({ ...options, queryKey: ['admin-seo', 'sitemaps'], queryFn: SeoGrowthApi.sitemaps, enabled: panel === 'sitemaps' }),
    bing: useQuery({ ...options, queryKey: ['admin-seo', 'bing'], queryFn: SeoGrowthApi.bing, enabled: panel === 'bing' }),
  };
}
