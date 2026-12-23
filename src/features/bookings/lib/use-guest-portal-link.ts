import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';

interface PortalLink {
  url: string | null;
  eligible: boolean;
}

type PortalLinkAction = 'issue' | 'rotate' | 'revoke' | 'resend';

/** The personal link of a stay: read, issue, replace, revoke, send by email and copy. `prepare` runs before the first issue. */
export function useGuestPortalLink(bookingId: string, prepare?: () => Promise<unknown>) {
  const endpoint = `/bookings/${bookingId}/guest-portal`;
  const queryKey = ['guest-portal-link', bookingId];
  const client = useQueryClient();
  const [confirmation, setConfirmation] = useState<'rotate' | 'revoke' | null>(null);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const link = useQuery({ queryKey, queryFn: () => ApiClient.get<PortalLink>(endpoint), retry: false, gcTime: 0 });
  const change = useMutation({
    mutationFn: async (action: PortalLinkAction): Promise<PortalLink | void> => {
      if (action === 'issue') await prepare?.();
      if (action === 'revoke') return ApiClient.delete<void>(endpoint);
      if (action === 'resend') return ApiClient.post<void>(`${endpoint}/resend`);
      return ApiClient.post<PortalLink>(action === 'rotate' ? `${endpoint}/regenerate` : endpoint);
    },
    onSuccess: (data, action) => {
      if (data && (action === 'rotate' || action === 'issue')) client.setQueryData(queryKey, data);
      if (action === 'revoke') void client.invalidateQueries({ queryKey });
      setConfirmation(null);
    },
  });
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(new URL(value, window.location.origin).href);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };
  const confirm = () => {
    if (!confirmation) return;
    setCopyStatus(null);
    change.mutate(confirmation);
  };
  return { link, change, copy, copyStatus, confirmation, setConfirmation, confirm };
}
