import { ApiClient } from './client';

export const socialPlatforms = ['instagram', 'facebook', 'linkedin'] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];

export interface SocialAccount {
  platform: string;
  displayName: string | null;
  username: string | null;
  profileUrl: string | null;
}

export interface SocialStatus {
  configured: boolean;
  connected: boolean;
  accounts: SocialAccount[];
  canManage: boolean;
  checkedAt: string | null;
}

export type SocialPostStatus = 'Scheduled' | 'Publishing' | 'Published' | 'PartiallyPublished' | 'Failed' | 'Cancelled';

export interface SocialPlatformResult {
  platform: string;
  success: boolean;
  postUrl: string | null;
  error: string | null;
}

export interface SocialPost {
  id: string;
  assetId: string;
  platforms: string[];
  status: SocialPostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  results: SocialPlatformResult[];
  error: string | null;
  createdAt: string;
}

const social = '/campaigns/social';

export const socialStatusQueryKey = ['marketing-social-status'];
export const socialPostsQueryKey = (assetId: string) => ['marketing-social-posts', assetId];

export const marketingSocialApi = {
  status: (refresh = false) => ApiClient.get<SocialStatus>(social, refresh ? { refresh: true } : undefined),
  connect: () => ApiClient.post<{ url: string }>(social + '/connect', {}),
  publish: (assetId: string, platforms: string[], scheduledAt: string | null) =>
    ApiClient.post<SocialPost>(social + '/assets/' + assetId + '/publish', { platforms, scheduledAt }),
  posts: (assetId: string) => ApiClient.get<SocialPost[]>(social + '/posts', { assetId }),
  cancel: (postId: string) => ApiClient.post<void>(social + '/posts/' + postId + '/cancel', {}),
};
