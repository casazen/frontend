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
