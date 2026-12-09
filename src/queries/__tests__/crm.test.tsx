import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { campaignsApi } from '@/api/campaigns.api';
import { CrmApi } from '@/api/crm.api';
import i18n from '@/i18n/config';
import { queryClient as appQueryClient } from '@/lib/query-client';
import type { CrmProfileDetail } from '@/types/crm.types';
import { usePreviewCount } from '../campaigns';
import { CRM_GUESTS_KEY, useCrmOverview, useGuestCrmProfile, useGuestCrmProfiles, useSaveProfileTags, useSendImportedConfirmations } from '../crm';

vi.mock('@/api/crm.api', () => ({
  CrmApi: { getGuests: vi.fn(), getGuest: vi.fn(), setTags: vi.fn(), sendConfirmation: vi.fn(), sendImportedConfirmations: vi.fn() },
}));
vi.mock('@/api/campaigns.api', () => ({ campaignsApi: { getSegmentPreview: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const PROFILE = '0b8f5d6e-1111-4a22-8333-aaaaaaaaaaa1';

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

describe('the CRM profiles are read again on every visit, with the options of the real query client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
    vi.mocked(CrmApi.getGuests).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    vi.mocked(CrmApi.getGuest).mockResolvedValue({ id: PROFILE } as CrmProfileDetail);
  });
  afterEach(() => client.clear());

  it('theRealClient_KeepsAReadFreshForMinutes_SoOnlyAnExplicitRefetchOnMountReadsAgain', () => {
    expect(appQueryClient.getDefaultOptions().queries?.staleTime).toBeGreaterThanOrEqual(60_000);
    expect(appQueryClient.getDefaultOptions().queries?.refetchOnMount).toBe(false);
  });

  it('useGuestCrmProfiles_AVisitRightAfterAnother_ReadsTheListAgain', async () => {
    const first = renderHook(() => useGuestCrmProfiles({ page: 1, pageSize: 20 }), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();

    const second = renderHook(() => useGuestCrmProfiles({ page: 1, pageSize: 20 }), { wrapper });

    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(second.result.current.isFetching).toBe(false));
  });

  it('useGuestCrmProfile_AVisitRightAfterAnother_ReadsTheProfileAgain', async () => {
    const first = renderHook(() => useGuestCrmProfile(PROFILE), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();

    const second = renderHook(() => useGuestCrmProfile(PROFILE), { wrapper });

    await waitFor(() => expect(CrmApi.getGuest).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(second.result.current.isFetching).toBe(false));
  });

  it('useCrmOverview_AsksFourListsOfOneRow_AndReadsTheirTotals', async () => {
    vi.mocked(CrmApi.getGuests).mockImplementation(async (params) => {
      const totalCount = params?.minStays === 3 ? 6 : params?.minStays === 2 ? 14 : params?.reachableByEmail ? 25 : 40;
      return { items: [], totalCount, page: 1, pageSize: 1 };
    });

    const { result } = renderHook(() => useCrmOverview(), { wrapper });

    await waitFor(() => expect(result.current).toEqual({ guests: 40, reachableByEmail: 25, returned: 14, loyal: 6 }));
    expect(vi.mocked(CrmApi.getGuests).mock.calls.map(([params]) => params)).toEqual(
      expect.arrayContaining([
        { page: 1, pageSize: 1 },
        { reachableByEmail: true, page: 1, pageSize: 1 },
        { minStays: 2, page: 1, pageSize: 1 },
        { minStays: 3, page: 1, pageSize: 1 },
      ]),
    );
  });

  it('useCrmOverview_OneListFails_IsUndefinedSoTheStripIsNeverHalfDrawn', async () => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(CrmApi.getGuests).mockImplementation(async (params) => {
      if (params?.minStays === 3) throw new Error('boom');
      return { items: [], totalCount: 7, page: 1, pageSize: 1 };
    });

    const { result } = renderHook(() => useCrmOverview(), { wrapper });

    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledTimes(4));
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(result.current).toBeUndefined();
  });

  it('useCrmOverview_ATagOrAMergeChangesTheList_ReadsTheNumbersAgain', async () => {
    const { result } = renderHook(() => useCrmOverview(), { wrapper });
    await waitFor(() => expect(result.current).toBeDefined());
    expect(CrmApi.getGuests).toHaveBeenCalledTimes(4);

    await client.invalidateQueries({ queryKey: CRM_GUESTS_KEY });

    expect(CrmApi.getGuests).toHaveBeenCalledTimes(8);
  });

  it('useCrmOverview_TheListChangedWhileOffScreen_ReadsTheNumbersAgainWhenShown', async () => {
    const first = renderHook(() => useCrmOverview(), { wrapper });
    await waitFor(() => expect(first.result.current).toBeDefined());
    first.unmount();
    renderHook(() => useCrmOverview(), { wrapper }).unmount();
    expect(CrmApi.getGuests).toHaveBeenCalledTimes(4);

    await client.invalidateQueries({ queryKey: CRM_GUESTS_KEY });
    const again = renderHook(() => useCrmOverview(), { wrapper });

    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledTimes(8));
    await waitFor(() => expect(again.result.current).toBeDefined());
  });

  it('useSaveProfileTags_TheCountOfAGroupWasOffScreen_IsReadAgainWhenShownAndNotBefore', async () => {
    vi.mocked(campaignsApi.getSegmentPreview).mockResolvedValue({ count: 3 } as never);
    vi.mocked(CrmApi.setTags).mockResolvedValue(undefined as never);
    const first = renderHook(() => usePreviewCount('g1'), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();
    renderHook(() => usePreviewCount('g1'), { wrapper }).unmount();
    expect(campaignsApi.getSegmentPreview).toHaveBeenCalledTimes(1);

    const tags = renderHook(() => useSaveProfileTags(), { wrapper });
    await act(() => tags.result.current.mutateAsync({ id: PROFILE, tags: ['vip'] }));
    const again = renderHook(() => usePreviewCount('g1'), { wrapper });

    await waitFor(() => expect(campaignsApi.getSegmentPreview).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(again.result.current.isFetching).toBe(false));
  });

  it('usePreviewCount_AnotherGroupIsChosen_NeverShowsTheCountOfThePreviousGroup', async () => {
    let answerSecond: (value: never) => void = () => undefined;
    vi.mocked(campaignsApi.getSegmentPreview).mockImplementation((segmentId: string) =>
      segmentId === 'g1' ? Promise.resolve({ count: 0 } as never) : new Promise((resolve) => (answerSecond = resolve)),
    );
    const { result, rerender } = renderHook(({ segmentId }) => usePreviewCount(segmentId), { wrapper, initialProps: { segmentId: 'g1' } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    rerender({ segmentId: 'g2' });

    await waitFor(() => expect(campaignsApi.getSegmentPreview).toHaveBeenCalledWith('g2', undefined));
    expect(result.current.data).toBeUndefined();
    act(() => answerSecond({ count: 5 } as never));
    await waitFor(() => expect(result.current.data).toEqual({ count: 5 }));
  });
});

describe('the confirmation asked for the imported guests says what left and what waits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  });
  afterEach(() => client.clear());

  async function send(answer: { queued: number; remaining: number }) {
    vi.mocked(CrmApi.sendImportedConfirmations).mockResolvedValue(answer);
    const { result } = renderHook(() => useSendImportedConfirmations(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(null);
    });
  }

  it('useSendImportedConfirmations_TodaysLimitAlreadyUsed_SaysOnlyThatTheOthersWaitForTomorrow', async () => {
    await send({ queued: 0, remaining: 50 });

    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith(i18n.t('crm.importedConfirmations.limitReached', { count: 50 }));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('useSendImportedConfirmations_SomeLeftAndSomeWait_SaysBoth', async () => {
    await send({ queued: 200, remaining: 50 });

    expect(toast.success).toHaveBeenCalledWith(i18n.t('crm.importedConfirmations.queued', { count: 200 }));
    expect(toast.info).toHaveBeenCalledWith(i18n.t('crm.importedConfirmations.remaining', { count: 50 }));
  });

  it('useSendImportedConfirmations_NothingToAsk_SaysEveryImportedGuestWasAsked', async () => {
    await send({ queued: 0, remaining: 0 });

    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith(i18n.t('crm.importedConfirmations.none'));
  });
});
