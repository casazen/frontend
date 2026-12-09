import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetQueryKey, revisionsQueryKey, singleAssetQueryKey } from '@/api/marketing-studio.api';
import { marketingTemplatesApi, type TemplateApplyRequest, type TemplateLanguage, type TemplateWrite } from '@/api/marketing-templates.api';
import { refreshSegmentList } from './campaigns';

export const TEMPLATES_QUERY_KEY = ['marketing-templates'];

export function useMarketingTemplates(language: TemplateLanguage | undefined, enabled = true) {
  return useQuery({
    queryKey: [...TEMPLATES_QUERY_KEY, language ?? 'default'],
    queryFn: () => marketingTemplatesApi.list(language),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useSaveTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, write }: { id: string | null; write: TemplateWrite }) =>
      id ? marketingTemplatesApi.update(id, write) : marketingTemplatesApi.create(write),
    onSuccess: () => client.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY }),
  });
}

export function useDeleteTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: marketingTemplatesApi.remove,
    onSuccess: () => client.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY }),
  });
}

// A content made from a template is in the studio's list, and a template applied to a campaign draft changes the campaign and its group's use.
export function useApplyTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: TemplateApplyRequest) => marketingTemplatesApi.apply(request),
    onSuccess: (applied) => {
      void client.invalidateQueries({ queryKey: assetQueryKey });
      void client.invalidateQueries({ queryKey: singleAssetQueryKey(applied.assetId) });
      void client.invalidateQueries({ queryKey: revisionsQueryKey(applied.assetId) });
      if (applied.campaignId) void client.invalidateQueries({ queryKey: ['campaigns'] });
      void refreshSegmentList(client);
    },
  });
}
