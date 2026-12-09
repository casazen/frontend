import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { assetQueryKey } from '@/api/marketing-studio.api';
import {
  marketingSocialApi,
  socialPostsQueryKey,
  socialStatusQueryKey,
  type PublishSocialInput,
  type SocialPublishResponse,
} from '@/api/marketing-social.api';
import { openFacebookLogin } from './meta-callback';

export interface SocialPublishVariables extends Omit<PublishSocialInput, 'returnPath'> {
  assetId: string;
  // The page the Facebook login comes back to; the current page when absent.
  returnPath?: string;
}

// The one «Pubblica» of the studio and of the social wizard. Without a valid connection the backend keeps the request and answers with the
// Facebook login: the browser goes there in the same tab, and the publication runs by itself once the host is back with the Page chosen.
export function useSocialPublish() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const location = useLocation();
  return useMutation<SocialPublishResponse, unknown, SocialPublishVariables>({
    mutationFn: ({ assetId, platforms, scheduledAt, returnPath }) =>
      marketingSocialApi.publish(assetId, {
        platforms,
        scheduledAt,
        returnPath: returnPath ?? `${location.pathname}${location.search}`,
      }),
    onSuccess: (response, { assetId, returnPath }) => {
      if (response.outcome === 'connect_required') {
        if (!openFacebookLogin(response.authorizeUrl ?? '', returnPath ?? `${location.pathname}${location.search}`))
          toast.error(t('marketingMeta.errors.loginUnavailable'));
        return;
      }
      void client.invalidateQueries({ queryKey: socialPostsQueryKey(assetId) });
      void client.invalidateQueries({ queryKey: assetQueryKey });
      void client.invalidateQueries({ queryKey: socialStatusQueryKey });
      toast.success(t(response.outcome === 'scheduled' ? 'marketingHub.studio.publish.scheduled' : 'marketingHub.studio.publish.sent'));
    },
  });
}
