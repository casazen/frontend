const META_KEYS: Record<string, string> = {
  marketing_social_reconnect_required: 'reconnect',
  meta_token_invalid: 'reconnect',
  meta_permission: 'reconnect',
  meta_deauthorized: 'reconnect',
  meta_rate_limited: 'rateLimited',
  meta_daily_limit: 'dailyLimit',
  meta_unconfirmed: 'unconfirmed',
  meta_media_unreachable: 'media',
  meta_media_too_large: 'media',
  meta_media_ratio: 'media',
  marketing_social_facebook_media: 'media',
  marketing_social_instagram_media: 'instagramMedia',
  meta_caption_too_long: 'captionTooLong',
  meta_policy_blocked: 'policy',
  meta_rejected: 'rejected',
  meta_link_unreadable: 'rejected',
  meta_container_timeout: 'rejected',
  meta_temporary: 'temporary',
  meta_duplicate: 'temporary',
};

// Short codes of the backend and of the provider, as words the host understands; the provider's own messages never reach the client.
export function postErrorKey(code: string | null): string {
  if (!code) return 'marketingHub.studio.publish.errors.generic';
  if (META_KEYS[code]) return `marketingMeta.postErrors.${META_KEYS[code]}`;
  if (code === 'no_answer') return 'marketingHub.studio.publish.errors.noAnswer';
  if (code === 'rejected' || code.startsWith('ayrshare_')) return 'marketingHub.studio.publish.errors.rejected';
  if (code === 'marketing_social_disabled') return 'marketingHub.studio.publish.errors.disabled';
  if (code === 'marketing_social_unavailable') return 'marketingHub.studio.publish.errors.unavailable';
  if (code === 'marketing_social_provider_error' || code === 'marketing_social_queue_error') return 'marketingHub.studio.publish.errors.provider';
  if (code.startsWith('meta_')) return 'marketingMeta.postErrors.rejected';
  return 'marketingHub.studio.publish.errors.generic';
}
