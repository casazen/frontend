import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assetQueryKey } from '@/api/marketing-studio.api';
import {
  marketingSocialApi,
  socialPostListQueryKey,
  socialPostsRootKey,
  socialStatusQueryKey,
  type SocialPostFilter,
} from '@/api/marketing-social.api';

export function useSocialPostList(filter: SocialPostFilter, enabled = true) {
  return useInfiniteQuery({
    queryKey: socialPostListQueryKey(filter),
    queryFn: ({ pageParam }) => marketingSocialApi.list(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    enabled,
    // A post being published changes in a few seconds: the page follows it without a reload.
    refetchInterval: (query) => (query.state.data?.pages.some((page) => page.items.some((item) => item.status === 'Publishing')) ? 5000 : false),
  });
}

// A post changes the list of the social page, the history of its content in the studio, the badge of the content and the count of the
// scheduled posts on the accounts card.
export function useRefreshSocialPosts() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: socialPostsRootKey });
    void client.invalidateQueries({ queryKey: assetQueryKey });
    void client.invalidateQueries({ queryKey: socialStatusQueryKey });
  };
}

export function useCancelSocialPost() {
  const refresh = useRefreshSocialPosts();
  return useMutation({ mutationFn: marketingSocialApi.cancel, onSuccess: refresh });
}

export function useRescheduleSocialPost() {
  const refresh = useRefreshSocialPosts();
  return useMutation({
    mutationFn: ({ postId, scheduledAt }: { postId: string; scheduledAt: string }) => marketingSocialApi.reschedule(postId, scheduledAt),
    onSuccess: refresh,
  });
}
