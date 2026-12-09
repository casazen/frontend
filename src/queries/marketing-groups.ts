import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { campaignsApi } from '@/api/campaigns.api';
import { CrmApi } from '@/api/crm.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { SEGMENTS_QUERY_KEY, refreshAudienceCounts } from '@/queries/campaigns';
import { CRM_GUESTS_KEY, CRM_GUEST_KEY } from '@/queries/crm';
import type { AudienceReason } from '@/types/campaign.types';

export const GROUP_MEMBERS_PAGE_SIZE = 20;

// Under the segments key, so that saving or deleting the group (refreshSegmentReaders) reads it again.
export const groupDetailKey = (segmentId: string) => [...SEGMENTS_QUERY_KEY, segmentId, 'detail'] as const;

export function useGroup(segmentId: string | undefined) {
  return useQuery({
    queryKey: groupDetailKey(segmentId ?? ''),
    queryFn: () => campaignsApi.getSegment(segmentId as string),
    enabled: Boolean(segmentId),
    refetchOnMount: 'always',
  });
}

export interface GroupMembersParams {
  segmentId: string;
  audienceReason?: AudienceReason;
  page: number;
}

// The members are the CRM list narrowed by the server to the group (rules applied now, as a send would): the same key as the guest list, so
// that every change of a guest marks it old.
export function useGroupMembers({ segmentId, audienceReason, page }: GroupMembersParams, enabled: boolean) {
  return useQuery({
    queryKey: [...CRM_GUESTS_KEY, 'group', segmentId, audienceReason ?? null, page],
    queryFn: () => CrmApi.getGuests({ segmentId, audienceReason, page, pageSize: GROUP_MEMBERS_PAGE_SIZE }),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}

// A request moves guests from «to confirm» only when they click the link, but the list shows who was just asked: both are read again.
function refreshAfterConfirmation(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: CRM_GUESTS_KEY });
  void queryClient.invalidateQueries({ queryKey: CRM_GUEST_KEY });
  void refreshAudienceCounts(queryClient);
}

export function useRequestMemberConfirmation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contactId: string) => CrmApi.sendConfirmation(contactId),
    onSuccess: (result) => {
      refreshAfterConfirmation(queryClient);
      if (result.sent) toast.success(i18n.t('crm.contacts.confirmationSent'));
      else toast.info(i18n.t('crm.contacts.confirmationTooSoon'));
    },
    onError: (error) => {
      refreshAfterConfirmation(queryClient);
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('crm.contacts.confirmationError'));
    },
  });
}

export function useRequestGroupConfirmations() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (segmentId: string) => campaignsApi.requestGroupConfirmations(segmentId),
    onSuccess: (result) => {
      refreshAfterConfirmation(queryClient);
      if (result.queued > 0) {
        toast.success(i18n.t('marketingGroups.bulk.queued', { count: result.queued }));
        if (result.remaining > 0) toast.info(i18n.t('marketingGroups.bulk.remaining', { count: result.remaining }));
      } else if (result.remaining > 0) {
        toast.info(i18n.t('marketingGroups.bulk.remaining', { count: result.remaining }));
      } else {
        toast.info(i18n.t('marketingGroups.bulk.none'));
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('marketingGroups.bulk.error'));
    },
  });
}
