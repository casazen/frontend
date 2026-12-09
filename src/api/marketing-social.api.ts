import { ApiClient } from './client';

export const socialPlatforms = ['instagram', 'facebook', 'linkedin'] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];

export interface SocialAccount {
  platform: string;
  displayName: string | null;
  username: string | null;
  profileUrl: string | null;
}

export type SocialProvider = 'meta' | 'ayrshare';

export interface SocialStatus {
  configured: boolean;
  connected: boolean;
  accounts: SocialAccount[];
  canManage: boolean;
  checkedAt: string | null;
  provider?: SocialProvider | null;
  // The networks the provider publishes to: LinkedIn is not one under Meta.
  platforms?: string[];
  reconnectRequired?: boolean;
  // `redirect`: Facebook Login in the same tab; `popup`: the provider's own page in a new tab.
  connectMode?: 'redirect' | 'popup';
  scheduledPosts?: number;
  lastError?: string | null;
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
  link?: string | null;
}

export type SocialPublishOutcome = 'publishing' | 'scheduled' | 'connect_required';

export interface SocialPublishResponse {
  outcome: SocialPublishOutcome;
  post: SocialPost | null;
  // Only with `connect_required`: the Facebook login the browser opens in the same tab.
  authorizeUrl: string | null;
}

export interface SocialConnectResponse {
  url: string;
  mode: 'redirect' | 'popup';
}

export interface MetaPageCandidate {
  id: string;
  name: string;
  link: string | null;
  instagramId: string | null;
  instagramUsername: string | null;
}

export interface MetaPublishOutcome {
  outcome: 'publishing' | 'scheduled' | 'error';
  post: SocialPost | null;
  error: string | null;
}

export interface MetaLinkView {
  state: 'pick' | 'done' | 'none';
  candidates: MetaPageCandidate[];
  status: SocialStatus | null;
  publish: MetaPublishOutcome | null;
  returnPath: string | null;
}

// A row of the social page: the post with the content it comes from, and what the host may still do with it.
export interface SocialPostItem extends SocialPost {
  when: string;
  subject: string;
  channel: string;
  propertyId: string | null;
  captionExcerpt: string;
  mediaUrl: string | null;
  canCancel: boolean;
  canRetry: boolean;
  canReschedule: boolean;
}

export interface SocialPostPage {
  items: SocialPostItem[];
  // The cursor of the next, older page; null on the last one.
  next: string | null;
}

export interface SocialPostFilter {
  status?: SocialPostStatus[];
  platform?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface LatestSocialPost {
  id: string;
  status: SocialPostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  error: string | null;
}

export interface PublishSocialInput {
  platforms: string[];
  scheduledAt: string | null;
  // A path of the web app the Facebook login comes back to; the backend keeps it only if it is one.
  returnPath?: string | null;
}

const social = '/campaigns/social';

export const socialStatusQueryKey = ['marketing-social-status'];
export const socialPostsQueryKey = (assetId: string) => ['marketing-social-posts', assetId];
// Under the same root as the posts of one content, so a publication refreshes the studio panel and the social page together.
export const socialPostsRootKey = ['marketing-social-posts'];
export const socialPostListQueryKey = (filter: SocialPostFilter) => ['marketing-social-posts', 'list', filter];

// Repeated keys (`status=Failed&status=Scheduled`), the form ASP.NET binds to a list; axios would write `status[]=`.
function listParams(filter: SocialPostFilter, before?: string | null): URLSearchParams {
  const params = new URLSearchParams();
  for (const status of filter.status ?? []) params.append('status', status);
  if (filter.platform) params.set('platform', filter.platform);
  if (filter.from) params.set('from', filter.from);
  if (filter.to) params.set('to', filter.to);
  if (before) params.set('before', before);
  return params;
}

export const marketingSocialApi = {
  status: (refresh = false) => ApiClient.get<SocialStatus>(social, refresh ? { refresh: true } : undefined),
  connect: () => ApiClient.post<SocialConnectResponse>(social + '/connect', {}),
  disconnect: () => ApiClient.delete<void>(social + '/connection'),
  publish: (assetId: string, input: PublishSocialInput) =>
    ApiClient.post<SocialPublishResponse>(social + '/assets/' + assetId + '/publish', input),
  posts: (assetId: string) => ApiClient.get<SocialPost[]>(social + '/posts', { assetId }),
  cancel: (postId: string) => ApiClient.post<void>(social + '/posts/' + postId + '/cancel', {}),
  list: (filter: SocialPostFilter, before?: string | null) => ApiClient.get<SocialPostPage>(social + '/posts/list', listParams(filter, before)),
  retry: (postId: string, returnPath: string) => ApiClient.post<SocialPublishResponse>(social + '/posts/' + postId + '/retry', { returnPath }),
  reschedule: (postId: string, scheduledAt: string) => ApiClient.patch<SocialPost>(social + '/posts/' + postId, { scheduledAt }),
  metaComplete: (code: string, state: string) => ApiClient.post<MetaLinkView>(social + '/meta/complete', { code, state }),
  metaSession: () => ApiClient.get<MetaLinkView>(social + '/meta/session'),
  metaSelect: (pageId: string) => ApiClient.post<MetaLinkView>(social + '/meta/select', { pageId }),
};
