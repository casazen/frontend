import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { marketingSocialApi, socialStatusQueryKey, type SocialStatus } from '@/api/marketing-social.api';
import { onMetaChange, openFacebookLogin } from '../meta/meta-callback';

export function useSocialStatus() {
  const client = useQueryClient();
  useEffect(() => onMetaChange(() => void client.invalidateQueries({ queryKey: socialStatusQueryKey })), [client]);
  return useQuery({ queryKey: socialStatusQueryKey, queryFn: () => marketingSocialApi.status() });
}

// Meta: Facebook Login in the same tab, back to this page. Ayrshare: its own linking page in a new tab, opened on the click because browsers
// block a window opened after an await.
export function useSocialConnect() {
  const { t } = useTranslation();
  const location = useLocation();
  const connect = useMutation({ mutationFn: marketingSocialApi.connect });
  const start = (mode: SocialStatus['connectMode']) => {
    const popup = mode === 'popup' ? window.open('about:blank', '_blank') : null;
    if (popup) popup.opener = null;
    connect.mutate(undefined, {
      onSuccess: ({ url, mode: answered }) => {
        if (answered === 'redirect') {
          popup?.close();
          if (!openFacebookLogin(url, `${location.pathname}${location.search}`)) toast.error(t('marketingMeta.errors.loginUnavailable'));
          return;
        }
        if (!/^https:\/\//i.test(url)) {
          popup?.close();
          return;
        }
        if (popup) popup.location.href = url;
        else window.location.assign(url);
      },
      onError: () => popup?.close(),
    });
  };
  return { start, mutation: connect };
}

export function warningOf(status: SocialStatus): string | null {
  if (status.lastError === 'meta_deauthorized') return 'marketingMeta.card.deauthorized';
  if (status.reconnectRequired) return 'marketingMeta.card.reconnectText';
  if (status.lastError === 'meta_token_expiring') return 'marketingMeta.card.expiring';
  return null;
}
