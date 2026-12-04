// Short codes of the backend and of the provider, as words the host understands; the provider's own messages never reach the client.
export function postErrorKey(code: string | null): string {
  if (!code) return 'marketingHub.studio.publish.errors.generic';
  if (code === 'no_answer') return 'marketingHub.studio.publish.errors.noAnswer';
  if (code === 'rejected' || code.startsWith('ayrshare_')) return 'marketingHub.studio.publish.errors.rejected';
  if (code === 'marketing_social_disabled') return 'marketingHub.studio.publish.errors.disabled';
  if (code === 'marketing_social_unavailable') return 'marketingHub.studio.publish.errors.unavailable';
  if (code === 'marketing_social_provider_error' || code === 'marketing_social_queue_error') return 'marketingHub.studio.publish.errors.provider';
  return 'marketingHub.studio.publish.errors.generic';
}
