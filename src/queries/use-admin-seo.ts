import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminSeoApi } from '@/api/admin-seo.api';
import type {
  ApproveSeoRevisionRequest,
  SaveSeoDraftRequest,
  SeoGenerateRequest,
  SeoPagesQuery,
  UpdateAiSettingsRequest,
  WithdrawSeoPageRequest,
} from '@/types/seo.types';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const ADMIN_SEO_KEY = 'admin-seo';

export function useSeoPages(params?: SeoPagesQuery) {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'pages', params],
    queryFn: () => AdminSeoApi.listPages(params),
    placeholderData: keepPreviousData,
  });
}

export function useSeoPageDetail(pageId: string | null) {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'page', pageId],
    queryFn: () => AdminSeoApi.getPage(pageId as string),
    enabled: pageId !== null,
  });
}

export function useSeoComuni() {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'comuni'],
    queryFn: () => AdminSeoApi.listComuni(),
  });
}

export function useAiSettings() {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'ai'],
    queryFn: () => AdminSeoApi.getAiSettings(),
  });
}

export function useUpdateAiSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateAiSettingsRequest) => AdminSeoApi.updateAiSettings(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY, 'ai'] });
      toast.success(i18n.t('toast.seoAiSettingsSaved'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.seoAiSettingsFailed'));
    },
  });
}

export function useSaveSeoDraft() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pageId, body }: { pageId: string; body: SaveSeoDraftRequest }) =>
      AdminSeoApi.saveDraft(pageId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.success(i18n.t('toast.seoDraftSaved'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.seoDraftFailed'));
    },
  });
}

export function usePlatformAiBudget() {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'budget'],
    queryFn: () => AdminSeoApi.getBudget(),
  });
}

export function useSeoTopComuni(days: number) {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'top-comuni', days],
    queryFn: () => AdminSeoApi.getTopComuni(days),
    refetchOnMount: 'always',
  });
}

export function useGenerateSeoPages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: SeoGenerateRequest) => AdminSeoApi.generatePages(request),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.success(i18n.t('toast.seoGenerated', { estimatedPages: result.estimatedPages }));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.seoGenerateFailed'));
    },
  });
}

export function useApproveSeoRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pageId, body }: { pageId: string; body: ApproveSeoRevisionRequest }) =>
      AdminSeoApi.approveRevision(pageId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.success(i18n.t('toast.seoRevisionApproved'));
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.seoRevisionApproveFailed'));
    },
  });
}

export function useWithdrawSeoPage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pageId, body }: { pageId: string; body: WithdrawSeoPageRequest }) =>
      AdminSeoApi.withdrawPage(pageId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.success(i18n.t('toast.seoPageWithdrawn'));
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: [ADMIN_SEO_KEY] });
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.seoPageWithdrawFailed'));
    },
  });
}

export function useSearchConsole() {
  return useQuery({
    queryKey: [ADMIN_SEO_KEY, 'search-console'],
    queryFn: AdminSeoApi.getSearchConsole,
    retry: false,
    gcTime: 0,
    select: (report) => ({
      ...report,
      stale: !!report.updatedAt && Date.now() - Date.parse(report.updatedAt) > 36 * 3600000,
    }),
  });
}
