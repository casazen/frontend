import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiClient } from '@/api/client';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { copyTextToClipboard } from '@/lib/utils';
import { useBookingCheckInSession, useCreateCheckInLink, useResendCheckInLink } from '@/queries/use-checkin';

export interface CheckInInvite {
  remind?: () => void;
  copyLink?: () => void;
  busy: boolean;
}

/** Asking the guest for the missing data: by e-mail or with the link in the clipboard. Without an action when the stay has no link to send any more. */
export function useCheckInInvite(bookingId: string, enabled: boolean): CheckInInvite {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const portal = flags.guestPortal;
  const session = useBookingCheckInSession(enabled ? bookingId : '').data;
  const endpoint = `/bookings/${bookingId}/guest-portal`;
  const link = useQuery({
    queryKey: ['guest-portal-link', bookingId],
    queryFn: () => ApiClient.get<{ url: string | null; eligible: boolean }>(endpoint),
    enabled: enabled && portal,
    retry: false,
    gcTime: 0,
  }).data;
  const create = useCreateCheckInLink(bookingId);
  const resend = useResendCheckInLink(bookingId);
  const open = Boolean(session?.canIssueLink) && session?.status !== 'Completo' && session?.status !== 'AlloggiatiInviato';
  const live = open && Boolean(session?.status) && session?.status !== 'Scaduto';

  const remindOnPortal = useMutation({
    mutationFn: async () => {
      if (!live) await create.mutateAsync();
      await ApiClient.post<void>(`${endpoint}/resend`);
    },
    onSuccess: () => { toast.success(t('checkInFollowUp.reminderQueued')); },
    onError: () => { toast.error(t('guestPortal.host.changeError')); },
  });

  const copy = async (value: string) => {
    try {
      await copyTextToClipboard(value);
      toast.success(t('checkin.linkCopied'));
    } catch {
      toast.error(t('checkin.link.copyFailed'));
    }
  };
  const portalUrl = link?.eligible && link.url ? new URL(link.url, window.location.origin) : null;
  portalUrl?.searchParams.set('page', 'checkin');

  const busy = create.isPending || resend.isPending || remindOnPortal.isPending;
  if (!enabled || !open) return { busy };
  if (portal) {
    return {
      busy,
      remind: link?.eligible ? () => remindOnPortal.mutate() : undefined,
      copyLink: live && portalUrl ? () => void copy(portalUrl.href) : undefined,
    };
  }
  return { busy, remind: () => resend.mutate(undefined) };
}
