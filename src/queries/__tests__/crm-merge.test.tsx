import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { campaignsApi } from '@/api/campaigns.api';
import { CrmApi } from '@/api/crm.api';
import { CrmMergeApi } from '@/api/crm-merge.api';
import { queryClient as appQueryClient } from '@/lib/query-client';
import { guestCategoriesQueryKey, useGuestCategories, usePreviewCount } from '@/queries/campaigns';
import { CRM_GUESTS_KEY, crmGuestKey, useCrmOverview } from '@/queries/crm';
import { MERGE_CANDIDATES_KEY, useDismissMergeCandidate, useMergeProfiles } from '../crm-merge';

vi.mock('@/api/crm-merge.api', () => ({
  CrmMergeApi: { getCandidates: vi.fn(), dismiss: vi.fn(), merge: vi.fn() },
}));
vi.mock('@/api/crm.api', () => ({ CrmApi: { getGuests: vi.fn() } }));
vi.mock('@/api/campaigns.api', () => ({ campaignsApi: { getSegmentPreview: vi.fn(), getGuestCategories: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const GONE = '11111111-1111-4111-8111-111111111111';
const KEPT = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const CANDIDATE = 'c1c1c1c1-0000-4000-8000-000000000001';
const LIST_KEY = [...CRM_GUESTS_KEY, { page: 1, pageSize: 20 }] as const;
const PROPOSALS_KEY = [...MERGE_CANDIDATES_KEY, 1] as const;

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

function seedWhatTheAppHasRead() {
  client.setQueryData(LIST_KEY, { items: [], totalCount: 0, page: 1, pageSize: 20 });
  client.setQueryData(crmGuestKey(GONE), { id: GONE });
  client.setQueryData(crmGuestKey(KEPT), { id: KEPT });
  client.setQueryData(crmGuestKey(OTHER), { id: OTHER });
  client.setQueryData(PROPOSALS_KEY, { items: [], totalCount: 0, page: 1, pageSize: 20 });
}

const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;

function problem(status: number, code: string): AxiosError {
  const response = { status, statusText: String(status), data: { code }, headers: {}, config: {} } as unknown as AxiosResponse;
  return new AxiosError(code, String(status), undefined, undefined, response);
}

describe('useMergeProfiles: what a merge leaves behind in what the app has read', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
    seedWhatTheAppHasRead();
    vi.mocked(CrmMergeApi.merge).mockResolvedValue({} as never);
    vi.mocked(CrmApi.getGuests).mockResolvedValue({ items: [], totalCount: 4, page: 1, pageSize: 1 });
    vi.mocked(campaignsApi.getSegmentPreview).mockResolvedValue({ count: 3 } as never);
    vi.mocked(campaignsApi.getGuestCategories).mockResolvedValue({ loyalty: 'loyal' } as never);
  });
  afterEach(() => client.clear());

  it('useMergeProfiles_Merged_DropsThePageOfTheProfileThatWentAndReadsTheListTheProfilesAndTheProposalsAgain', async () => {
    const { result } = renderHook(() => useMergeProfiles(), { wrapper });

    await act(() => result.current.mutateAsync({ candidateId: CANDIDATE, survivorProfileId: KEPT, discardedProfileId: GONE }));

    expect(CrmMergeApi.merge).toHaveBeenCalledWith(CANDIDATE, KEPT);
    expect(client.getQueryData(crmGuestKey(GONE))).toBeUndefined();
    expect(stale(LIST_KEY)).toBe(true);
    expect(stale(crmGuestKey(KEPT))).toBe(true);
    expect(stale(crmGuestKey(OTHER))).toBe(true);
    expect(stale(PROPOSALS_KEY)).toBe(true);
    expect(toast.success).toHaveBeenCalledWith(i18n.t('crm.merge.mergeDone'));
  });

  it('useMergeProfiles_Merged_TheNumbersTheGroupCountsAndTheCategoriesOffScreenAreReadAgainWhenShown', async () => {
    renderHook(() => useCrmOverview(), { wrapper }).unmount();
    renderHook(() => usePreviewCount('g1'), { wrapper }).unmount();
    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledTimes(4));
    await waitFor(() => expect(campaignsApi.getSegmentPreview).toHaveBeenCalledTimes(1));
    client.setQueryData(guestCategoriesQueryKey(KEPT), { loyalty: 'first' });
    client.setQueryData(guestCategoriesQueryKey(GONE), { loyalty: 'first' });
    const { result } = renderHook(() => useMergeProfiles(), { wrapper });

    await act(() => result.current.mutateAsync({ candidateId: CANDIDATE, survivorProfileId: KEPT, discardedProfileId: GONE }));

    expect(client.getQueryData(guestCategoriesQueryKey(GONE))).toBeUndefined();
    renderHook(() => useCrmOverview(), { wrapper });
    renderHook(() => usePreviewCount('g1'), { wrapper });
    const categories = renderHook(() => useGuestCategories(KEPT), { wrapper });
    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledTimes(8));
    await waitFor(() => expect(campaignsApi.getSegmentPreview).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(categories.result.current.data).toEqual({ loyalty: 'loyal' }));
    expect(campaignsApi.getGuestCategories).toHaveBeenCalledWith(KEPT);
  });

  it('useMergeProfiles_TheServerRefuses_ClaimsNothingKeepsWhatWasReadAndReadsTheProposalsAgain', async () => {
    vi.mocked(CrmMergeApi.merge).mockRejectedValue(problem(409, 'crm_merge_not_proposed'));
    const { result } = renderHook(() => useMergeProfiles(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ candidateId: CANDIDATE, survivorProfileId: KEPT, discardedProfileId: GONE })).rejects.toThrow();
    });

    expect(toast.error).toHaveBeenCalledWith(i18n.t('apiErrors.codes.crmMergeNotProposed'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(client.getQueryData(crmGuestKey(GONE))).toEqual({ id: GONE });
    expect(stale(LIST_KEY)).toBe(false);
    expect(stale(crmGuestKey(KEPT))).toBe(false);
    expect(stale(PROPOSALS_KEY)).toBe(true);
  });
});

describe('useDismissMergeCandidate: what saying "not the same person" leaves behind', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    seedWhatTheAppHasRead();
    vi.mocked(CrmMergeApi.dismiss).mockResolvedValue(undefined);
  });
  afterEach(() => client.clear());

  it('useDismissMergeCandidate_Dismissed_KeepsTheProfilesAndReadsTheMarkOfTheListTheCountOfThePagesAndTheProposalsAgain', async () => {
    const { result } = renderHook(() => useDismissMergeCandidate(), { wrapper });

    await act(() => result.current.mutateAsync(CANDIDATE));

    expect(CrmMergeApi.dismiss).toHaveBeenCalledWith(CANDIDATE);
    expect(client.getQueryData(crmGuestKey(GONE))).toEqual({ id: GONE });
    expect(client.getQueryData(crmGuestKey(KEPT))).toEqual({ id: KEPT });
    expect(stale(LIST_KEY)).toBe(true);
    expect(stale(crmGuestKey(GONE))).toBe(true);
    expect(stale(crmGuestKey(KEPT))).toBe(true);
    expect(stale(PROPOSALS_KEY)).toBe(true);
    expect(toast.success).toHaveBeenCalledWith(i18n.t('crm.merge.dismissDone'));
  });

  it('useDismissMergeCandidate_TheServerRefuses_ClaimsNothingAndReadsTheProposalsAgain', async () => {
    vi.mocked(CrmMergeApi.dismiss).mockRejectedValue(problem(404, 'crm_merge_candidate_not_found'));
    const { result } = renderHook(() => useDismissMergeCandidate(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(CANDIDATE)).rejects.toThrow();
    });

    expect(toast.error).toHaveBeenCalledWith(i18n.t('apiErrors.codes.crmMergeCandidateNotFound'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(stale(LIST_KEY)).toBe(false);
    expect(stale(PROPOSALS_KEY)).toBe(true);
  });
});
