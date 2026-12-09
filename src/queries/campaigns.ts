import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { campaignsApi } from '@/api/campaigns.api';
import { assetQueryKey } from '@/api/marketing-studio.api';
import type {
  ConditionDefinition,
  CreateSegmentDto,
  GuestMarketingCategoriesDto,
  GuestMarketingCategoriesEditDto,
  ScheduleCampaignDto,
  Segment,
  SubmitForApprovalDto,
  SuggestSegmentDto,
} from '@/types/campaign.types';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';

const UNSUPPORTED_STATUSES = [404, 405];
const SEGMENTS_KEY = 'segments';
const CAMPAIGNS_KEY = 'campaigns';
const GUEST_CATEGORIES_KEY = 'marketing-categories';

export const SEGMENTS_QUERY_KEY = [SEGMENTS_KEY] as const;

export const GUEST_CATEGORIES_QUERY_KEY = [GUEST_CATEGORIES_KEY] as const;

// The counts of a group follow the guests (their tags, interests and merges), which change on the CRM pages while the counts are off
// screen: they are marked old and read again when shown (refetchOnMount: true), never all at once, since each one reads the whole org.
export const refreshAudienceCounts = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({
    queryKey: SEGMENTS_QUERY_KEY,
    predicate: (query) => query.queryKey[1] === 'preview-condition' || query.queryKey[2] === 'preview',
  });

// Each group carries how many campaigns use it: a new campaign changes that number, not the counts of the guests.
// A query not on screen is not read again when it comes back (refetchOnMount: false), so this one list is read now.
export const refreshSegmentList = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: [SEGMENTS_KEY], exact: true, refetchType: 'all' });

// The campaigns and the AI contents show the name of their group, and the counts of a group depend on its rules.
function refreshSegmentReaders(queryClient: QueryClient, segmentId: string) {
  return Promise.all([
    refreshSegmentList(queryClient),
    queryClient.invalidateQueries({ queryKey: [SEGMENTS_KEY, segmentId], refetchType: 'all' }),
    queryClient.invalidateQueries({ queryKey: [CAMPAIGNS_KEY] }),
    queryClient.invalidateQueries({ queryKey: assetQueryKey, refetchType: 'all' }),
  ]);
}

// The list is older than the server when the group was deleted elsewhere or a campaign started using it meanwhile.
function refreshStaleSegments(queryClient: QueryClient, error: unknown) {
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  if (getHttpStatus(error) === 409 || code === 'segment_not_found') void refreshSegmentList(queryClient);
}

export function useSegments(enabled = true, options?: { fresh?: boolean }) {
  return useQuery({
    queryKey: [SEGMENTS_KEY],
    queryFn: () => campaignsApi.getSegments(),
    enabled,
    ...(options?.fresh ? { refetchOnMount: 'always' as const } : {}),
  });
}

export function useCreateSegment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSegmentDto) => campaignsApi.createSegment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SEGMENTS_KEY] });
      toast.success(i18n.t('campaigns.segment.created'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('campaigns.segment.createError'));
    },
  });
}

export interface UpdateSegmentInput extends CreateSegmentDto {
  id: string;
}

export function useUpdateSegment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name, condition }: UpdateSegmentInput) => campaignsApi.updateSegment(id, { name, condition }),
    onSuccess: (segment) => {
      queryClient.setQueryData<Segment[]>([SEGMENTS_KEY], (list) => list?.map((item) => (item.id === segment.id ? { ...item, ...segment } : item)));
      void refreshSegmentReaders(queryClient, segment.id);
      toast.success(i18n.t('marketingHub.groups.updated', { name: segment.name }));
    },
    onError: (error) => refreshStaleSegments(queryClient, error),
  });
}

export function useDeleteSegment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (segment: Segment) => campaignsApi.deleteSegment(segment.id),
    onSuccess: (_, segment) => {
      queryClient.setQueryData<Segment[]>([SEGMENTS_KEY], (list) => list?.filter((item) => item.id !== segment.id));
      queryClient.removeQueries({ queryKey: [SEGMENTS_KEY, segment.id] });
      void refreshSegmentReaders(queryClient, segment.id);
      toast.success(i18n.t('marketingHub.groups.deleted', { name: segment.name }));
    },
    onError: (error) => refreshStaleSegments(queryClient, error),
  });
}

export function usePreviewCount(segmentId: string, propertyId?: string) {
  return useQuery({
    queryKey: [SEGMENTS_KEY, segmentId, 'preview', propertyId ?? null],
    queryFn: () => campaignsApi.getSegmentPreview(segmentId, propertyId),
    enabled: !!segmentId,
    refetchOnMount: true,
    staleTime: 30_000,
  });
}

export function usePreviewCondition(condition: ConditionDefinition | null, propertyId?: string) {
  return useQuery({
    queryKey: [SEGMENTS_KEY, 'preview-condition', condition, propertyId ?? null],
    queryFn: async () => {
      try {
        return await campaignsApi.previewCondition(condition as ConditionDefinition, propertyId);
      } catch (error) {
        if (UNSUPPORTED_STATUSES.includes(getHttpStatus(error) ?? 0)) return null;
        throw error;
      }
    },
    enabled: condition !== null,
    retry: false,
    refetchOnMount: true,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useSuggestSegment() {
  return useMutation({ mutationFn: ({ brief, current }: SuggestSegmentDto) => campaignsApi.suggestSegment(brief, current) });
}

export const guestCategoriesQueryKey = (profileId: string) => [GUEST_CATEGORIES_KEY, profileId] as const;

export function useGuestCategories(profileId: string) {
  return useQuery({
    queryKey: guestCategoriesQueryKey(profileId),
    queryFn: () => campaignsApi.getGuestCategories(profileId),
    refetchOnMount: true,
  });
}

export function useSaveGuestCategories(profileId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (edit: GuestMarketingCategoriesEditDto) => campaignsApi.saveGuestCategories(profileId, edit),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: guestCategoriesQueryKey(profileId) });
      void refreshAudienceCounts(queryClient);
      toast.success(i18n.t('marketingHub.guestCategories.saved'));
    },
  });
}

export function useSuggestGuestInterests(profileId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => campaignsApi.suggestGuestInterests(profileId),
    // The server keeps the proposals on the guest, so the card shows them again when it is opened later.
    onSuccess: (answer) =>
      queryClient.setQueryData<GuestMarketingCategoriesDto>(guestCategoriesQueryKey(profileId), (current) =>
        current ? { ...current, suggestedInterests: answer.suggestedInterests } : current,
      ),
  });
}

export function useCampaigns(enabled = true) {
  return useQuery({
    queryKey: [CAMPAIGNS_KEY],
    queryFn: () => campaignsApi.getCampaigns(),
    enabled,
    refetchOnMount: 'always',
    refetchInterval: (query) =>
      query.state.data?.some((c) => c.status === 'PendingApproval' || c.status === 'Scheduled') ? 15000 : false,
  });
}

export function useSubmitForApproval() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SubmitForApprovalDto) => campaignsApi.submitForApproval(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CAMPAIGNS_KEY] });
      toast.success(i18n.t('campaigns.approval.submitted'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('campaigns.approval.submitError'));
    },
  });
}

export function useScheduleCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ScheduleCampaignDto) => campaignsApi.scheduleCampaign(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CAMPAIGNS_KEY] });
      toast.success(i18n.t('campaigns.schedule.scheduled'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('campaigns.schedule.scheduleError'));
    },
  });
}

export function useCampaignReport(campaignId: string) {
  return useQuery({
    queryKey: [CAMPAIGNS_KEY, campaignId, 'report'],
    queryFn: () => campaignsApi.getCampaignReport(campaignId),
    enabled: !!campaignId,
  });
}

export const campaignDetailKey = (id: string) => [CAMPAIGNS_KEY, id, 'detail'] as const;
export const campaignPreviewKey = (id: string) => [CAMPAIGNS_KEY, id, 'preview'] as const;

// A campaign that is leaving changes by itself: its page is read again until the send is over.
const MOVING_STATUSES = new Set(['Scheduled', 'Sending', 'PendingApproval']);

export function useCampaignDetail(id: string) {
  return useQuery({
    queryKey: campaignDetailKey(id),
    queryFn: () => campaignsApi.getCampaignDetail(id),
    enabled: !!id,
    refetchOnMount: 'always',
    retry: (count, error) => getHttpStatus(error) !== 404 && count < 2,
    refetchInterval: (query) => (query.state.data && MOVING_STATUSES.has(query.state.data.status) ? 15000 : false),
  });
}

export function useCampaignPreview(id: string, enabled = true) {
  return useQuery({
    queryKey: campaignPreviewKey(id),
    queryFn: () => campaignsApi.getCampaignPreview(id),
    enabled: !!id && enabled,
    refetchOnMount: 'always',
  });
}

// Every action changes the campaign, its row, the library contents that point to it and, for the approval actions, the queue.
export function refreshCampaign(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [CAMPAIGNS_KEY] }),
    queryClient.invalidateQueries({ queryKey: assetQueryKey }),
    queryClient.invalidateQueries({ queryKey: ['approval-queue'] }),
    refreshSegmentList(queryClient),
  ]);
}

export type CampaignCommand =
  | { kind: 'submit' }
  | { kind: 'approve' }
  | { kind: 'withdraw' }
  | { kind: 'returnToDraft' }
  | { kind: 'unschedule' }
  | { kind: 'schedule'; scheduledAt: string }
  | { kind: 'reschedule'; scheduledAt: string }
  | { kind: 'sendNow' }
  | { kind: 'delete' }
  | { kind: 'duplicate' }
  | { kind: 'test' }
  | { kind: 'update'; subject: string; body: string };

export type CampaignCommandResult = { kind: 'duplicate'; id: string } | { kind: 'test'; sentTo: string } | { kind: 'done' };

async function runCommand(id: string, command: CampaignCommand): Promise<CampaignCommandResult> {
  switch (command.kind) {
    case 'submit':
      await campaignsApi.submitForApproval({ campaignId: id });
      break;
    case 'approve':
      await campaignsApi.approveCampaign(id);
      break;
    case 'withdraw':
      await campaignsApi.withdrawCampaign(id);
      break;
    case 'returnToDraft':
      await campaignsApi.returnCampaignToDraft(id);
      break;
    case 'unschedule':
      await campaignsApi.unscheduleCampaign(id);
      break;
    case 'schedule':
      await campaignsApi.scheduleCampaign({ campaignId: id, scheduledAt: command.scheduledAt });
      break;
    case 'reschedule':
      await campaignsApi.rescheduleCampaign(id, command.scheduledAt);
      break;
    case 'sendNow':
      await campaignsApi.sendCampaignNow(id);
      break;
    case 'delete':
      await campaignsApi.deleteCampaign(id);
      break;
    case 'duplicate':
      return { kind: 'duplicate', id: (await campaignsApi.duplicateCampaign(id)).id };
    case 'test':
      return { kind: 'test', sentTo: (await campaignsApi.sendCampaignTest(id)).sentTo };
    case 'update':
      await campaignsApi.updateCampaignText(id, { subject: command.subject, body: command.body });
      break;
  }
  return { kind: 'done' };
}

export function useCampaignCommand(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: CampaignCommand) => runCommand(id, command),
    onSuccess: (_, command) => {
      if (command.kind === 'delete') queryClient.removeQueries({ queryKey: [CAMPAIGNS_KEY, id] });
      void refreshCampaign(queryClient);
    },
    // A conflict means the page is older than the campaign (approved elsewhere, sent meanwhile): it is read again.
    onError: (error) => {
      if (getHttpStatus(error) === 409) void refreshCampaign(queryClient);
    },
  });
}
