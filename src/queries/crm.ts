import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CrmApi } from '@/api/crm.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { refreshAudienceCounts } from '@/queries/campaigns';
import type { CrmProfileDetail, CrmProfileList, CrmProfileListParams } from '@/types/crm.types';

export const CRM_KEY = 'crm';

export const CRM_GUESTS_KEY = [CRM_KEY, 'guests'] as const;

export const CRM_GUEST_KEY = [CRM_KEY, 'guest'] as const;

export function crmGuestKey(id: string) {
  return [...CRM_GUEST_KEY, id] as const;
}

/**
 * One page of the CRM profiles, narrowed by the server to the properties the caller reaches. The list changes on
 * other screens, some of which know nothing of it: the tags and the contacts of a profile, a merge, and a consent withdrawn or a guest
 * erased in the privacy tab of the guest record. The query client does not read again on mount, and `true` would still skip a read
 * less than five minutes old (the staleTime of the client), leaving "reachable" on a guest who has just withdrawn the consent; so every
 * visit of the list reads again (`'always'`, as the profile and the proposals do). The rows of the last page stay on the screen,
 * dimmed, until those of the next one arrive.
 */
export function useGuestCrmProfiles(params?: CrmProfileListParams) {
  return useQuery({
    queryKey: [...CRM_GUESTS_KEY, params],
    queryFn: () => CrmApi.getGuests(params),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}

export interface CrmOverview {
  guests: number;
  reachableByEmail: number;
  returned: number;
  loyal: number;
}

const OVERVIEW_FILTERS: readonly CrmProfileListParams[] = [{}, { reachableByEmail: true }, { minStays: 2 }, { minStays: 3 }];
const OVERVIEW_STALE_MS = 60_000;

function combineOverview(results: ReadonlyArray<{ data: number | undefined }>): CrmOverview | undefined {
  const counts = results.map((result) => result.data);
  if (counts.some((count) => count === undefined)) return undefined;
  const [guests, reachableByEmail, returned, loyal] = counts as number[];
  return { guests, reachableByEmail, returned, loyal };
}

export function useCrmOverview(): CrmOverview | undefined {
  return useQueries({
    queries: OVERVIEW_FILTERS.map((filters) => ({
      queryKey: [...CRM_GUESTS_KEY, 'overview', filters],
      queryFn: () => CrmApi.getGuests({ ...filters, page: 1, pageSize: 1 }),
      select: (list: CrmProfileList) => list.totalCount,
      staleTime: OVERVIEW_STALE_MS,
      refetchOnMount: true,
    })),
    combine: combineOverview,
  });
}

/** The page of profiles the list shows now, read from the cache the list filled: the panel over the list moves through it without reading it again. */
export function useShownCrmProfiles(params: CrmProfileListParams) {
  return useQuery({
    queryKey: [...CRM_GUESTS_KEY, params],
    queryFn: () => CrmApi.getGuests(params),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });
}

export function useGuestCrmProfile(id: string | undefined) {
  return useQuery({
    queryKey: crmGuestKey(id ?? ''),
    queryFn: () => CrmApi.getGuest(id!),
    enabled: !!id,
    refetchOnMount: 'always',
  });
}

export function useSaveProfileTags() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, tags }: { id: string; tags: string[] }) => CrmApi.setTags(id, tags),
    onSuccess: (_result, { id, tags }) => {
      queryClient.setQueryData<CrmProfileDetail>(crmGuestKey(id), (profile) => (profile ? { ...profile, tags } : profile));
      void queryClient.invalidateQueries({ queryKey: CRM_GUESTS_KEY });
      void refreshAudienceCounts(queryClient);
      toast.success(i18n.t('crm.tags.success'));
    },
    onError: (error, { id }) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('crm.tags.error'));
      void queryClient.invalidateQueries({ queryKey: crmGuestKey(id) });
    },
  });
}

/**
 * Asks for the confirmation e-mail of a contact (`POST api/crm/contacts/{id}/send-confirmation`, the double opt-in of a consent that was
 * never confirmed). The profile is read again, after a success and after a refusal alike: the contact may have been confirmed or
 * suppressed meanwhile. 409 `crm_confirmation_limit_reached`, 409 `crm_contact_suppressed` and 422 `crm_confirmation_not_required`
 * are told in plain words; `sent: false` says one went out a few minutes ago and nothing was sent now.
 */
export function useSendContactConfirmation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ contactId }: { contactId: string; profileId: string }) => CrmApi.sendConfirmation(contactId),
    onSuccess: (result, { profileId }) => {
      void queryClient.invalidateQueries({ queryKey: crmGuestKey(profileId) });
      if (result.sent) toast.success(i18n.t('crm.contacts.confirmationSent'));
      else toast.info(i18n.t('crm.contacts.confirmationTooSoon'));
    },
    onError: (error, { profileId }) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('crm.contacts.confirmationError'));
      void queryClient.invalidateQueries({ queryKey: crmGuestKey(profileId) });
    },
  });
}

/**
 * Asks the confirmation e-mail for the imported addresses never asked (`POST api/crm/contacts/imported/send-confirmations`), of one house or of
 * every house the caller reaches. The server queues the e-mails and answers how many left and how many wait for another day (the daily limit of
 * the org); the lists and the cards are read again, since their contacts go from «to ask» to «asked».
 */
export function useSendImportedConfirmations() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (propertyId: string | null) => CrmApi.sendImportedConfirmations(propertyId),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: CRM_GUESTS_KEY });
      void queryClient.invalidateQueries({ queryKey: CRM_GUEST_KEY });
      if (result.queued > 0) {
        toast.success(i18n.t('crm.importedConfirmations.queued', { count: result.queued }));
        if (result.remaining > 0) toast.info(i18n.t('crm.importedConfirmations.remaining', { count: result.remaining }));
      } else if (result.remaining > 0) {
        toast.info(i18n.t('crm.importedConfirmations.limitReached', { count: result.remaining }));
      } else {
        toast.info(i18n.t('crm.importedConfirmations.none'));
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('crm.importedConfirmations.error'));
    },
  });
}
