import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { UsersApi, type GetUsersParams } from '@/api/users.api';
import { OrgsApi } from '@/api/orgs.api';
import type { RentalType, PlanTier, UserDetail, UserRole } from '@/types';
import type { OnboardingConsentsPayload } from '@/types/onboarding.types';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { isDemoMode } from '@/config/demo.config';
import { getDemoProfile } from '@/lib/demo-profile';

const USERS_KEY = 'users';

function refreshDirectory(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: [USERS_KEY] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'workspaces'] });
}

const ME_KEY = 'me';

export const ENTITLEMENT_QUERY_KEY = ['entitlement'] as const;

export function useUsers(params?: GetUsersParams) {
  return useQuery({
    queryKey: [USERS_KEY, params],
    queryFn: () => UsersApi.getUsers(params ?? {}),
    gcTime: 0,
  });
}

async function fetchMe(): Promise<UserDetail> {
  if (!isDemoMode) return UsersApi.getMe();
  try {
    return await UsersApi.getMe();
  } catch {
    return getDemoProfile();
  }
}

export function useMe() {
  return useQuery({
    queryKey: [ME_KEY],
    queryFn: fetchMe,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
}

export function useCurrentUser() {
  const query = useMe();
  return {
    ...query,
    user: query.data ?? null,
    org: query.data?.org ?? null,
    planTier: query.data?.org?.planTier ?? null,
  };
}

export function useEntitlement(enabled = true) {
  const { org, user } = useCurrentUser();
  return useQuery({
    queryKey: ENTITLEMENT_QUERY_KEY,
    queryFn: () => OrgsApi.getMyEntitlement(),
    enabled: enabled && !!org?.id && user?.onboardingRequired !== true,
    retry: false,
  });
}

export function useUserRoles(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [USERS_KEY, id, 'roles'],
    queryFn: () => UsersApi.getRoles(id),
    enabled: enabled && !!id,
    // Overrides the global 5-minute staleTime: an out-of-band change (Auth0 dashboard, onboarding, supplier claim)
    // must show up the next time the dialog opens, or saving would silently revert it.
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useUpdateUserRoles() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: UserRole[] }) => UsersApi.updateRoles(id, roles),
    onSuccess: () => {
      refreshDirectory(queryClient);
      toast.success(i18n.t('toast.roleUpdated'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.roleUpdateFailed'));
    },
  });
}

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      rentalType,
      planTier,
      isUpdate,
      consents,
    }: {
      rentalType: RentalType;
      planTier?: PlanTier;
      isUpdate?: boolean;
      consents?: OnboardingConsentsPayload;
    }) =>
      isUpdate
        ? UsersApi.putOnboarding({ rentalType, planTier })
        : UsersApi.postOnboarding({ rentalType, planTier, consents }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ME_KEY] });
      queryClient.invalidateQueries({ queryKey: ENTITLEMENT_QUERY_KEY });
    },
  });
}

export function useRenewConsents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (consents: OnboardingConsentsPayload) => UsersApi.renewConsents(consents),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [ME_KEY] }),
        queryClient.invalidateQueries({ queryKey: ENTITLEMENT_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['onboarding'] }),
      ]);
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => UsersApi.deactivateUser(id),
    onSuccess: (result) => {
      refreshDirectory(queryClient);
      // PL-03: the user is deactivated in CasaZen either way; Auth0 may still have to be updated by a retry.
      if (result?.auth0Synced === false) {
        toast.warning(i18n.t('toast.userDeactivatedAuth0NotSynced'));
      } else {
        toast.success(i18n.t('toast.userDeactivated'));
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.userDeactivateFailed'));
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => UsersApi.deleteRegisteredUser(id),
    onSuccess: () => {
      refreshDirectory(queryClient);
      toast.success(i18n.t('toast.userRemoved'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.userRemoveFailed'));
    },
  });
}

export function useReactivateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => UsersApi.reactivateUser(id),
    onSuccess: (result) => {
      refreshDirectory(queryClient);
      if (result?.auth0Synced === false) {
        toast.warning(i18n.t('toast.userReactivatedAuth0NotSynced'));
      } else {
        toast.success(i18n.t('toast.userReactivated'));
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.userReactivateFailed'));
    },
  });
}
