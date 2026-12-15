import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/use-auth';
import { useUserRoleState } from '@/hooks/use-user-roles';
import { ROLE_ADMIN } from '@/lib/auth-roles';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { ProfileLoadError } from '@/components/auth/profile-load-error';
import {
  getFirstPropertyRoute,
  isLinkedSupplier,
  isProfileLoadFailure,
  lacksCurrentConsents,
  needsFirstProperty,
  needsOnboarding,
} from '@/lib/onboarding';
import { searchWithoutOAuthCallback } from '@/lib/oauth-callback-paths';
import { readPendingSupplierClaim, SUPPLIER_CLAIM_PATH } from '@/lib/supplier-claim';
import { useMe } from '@/queries/use-users';
import { isAccountInactiveError } from '@/lib/api-errors';
import { ACCOUNT_INACTIVE_PATH } from '@/lib/axios';
import { useSignupAttributionSync } from '@/hooks/use-signup-attribution-sync';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { ONBOARDING_PLAN_PATH } from '@/lib/onboarding-parts';

/**
 * Sends to `/onboarding` only the users who need it (A1-01): hosts without an org or without a completed
 * onboarding. Platform admins and supplier-only users pass without an org, and so does an account linked to a supplier
 * profile (`supplierOrgId`, SU-02) even before the Supplier role reaches its token. A supplier who registered without
 * an account and still holds the claim token goes to `/register/claim` first (A4-02). A failed profile load is shown
 * as an error with retry, never as "not onboarded" (A1-19). A host onboarded but without any property goes on to the
 * creation of the first one (`hasProperties === false`).
 */
export function OnboardingGuard() {
  const { t } = useTranslation();
  const location = useLocation();
  const { isLoading: authLoading, isAuthenticated, user } = useAuth();
  const { roles, isResolved: rolesResolved } = useUserRoleState();
  const { data: profile, isLoading: profileLoading, error: profileError, refetch, isFetching } = useMe();
  const { flags, isLoading: flagsLoading } = useFeatureFlags();
  const passes =
    !authLoading &&
    isAuthenticated &&
    !!profile &&
    rolesResolved &&
    !needsOnboarding(user, profile, roles);
  useSignupAttributionSync(passes);

  if (authLoading || (isAuthenticated && ((profileLoading && !profile) || !rolesResolved))) {
    return <LoadingScreen message={t('shared.loading.defaultMessage')} />;
  }

  // Deactivated account (PL-03): the dedicated page, never the profile error with a retry that would fail again.
  if (isAuthenticated && isAccountInactiveError(profileError)) {
    return <Navigate to={ACCOUNT_INACTIVE_PATH} replace />;
  }

  if (isAuthenticated && !profile && isProfileLoadFailure(profileError)) {
    return <ProfileLoadError error={profileError} onRetry={() => void refetch()} isRetrying={isFetching} />;
  }

  // A staff account may also have an unfinished customer signup. Keep access to the
  // console and the area picker independent of that subscription. ContextRouteGuard
  // still requires the server's platform_admin context and the page's permissions.
  const isPlatformAdmin = roles.includes(ROLE_ADMIN);
  const inStaffConsole = isPlatformAdmin && /^\/(?:app\/)?admin(?:\/|$)/.test(location.pathname);
  const linkedSupplier = isLinkedSupplier(profile);
  const inSupplierArea = linkedSupplier && /^\/(?:app\/)?supplier(?:\/|$)/.test(location.pathname);
  const choosingArea = (isPlatformAdmin || linkedSupplier) && (location.pathname === '/app/choose-context' || location.pathname === '/');
  const hostArea = /^\/app\/(?:short-rent|long-rent|account)(?:\/|$)/.test(location.pathname);

  if (isAuthenticated && !inStaffConsole && !isLinkedSupplier(profile) && readPendingSupplierClaim()) {
    return <Navigate to={SUPPLIER_CLAIM_PATH} replace />;
  }

  if (isAuthenticated && !inStaffConsole && !inSupplierArea && !choosingArea &&
    (profile?.commercialSetupRequired === true || (linkedSupplier && hostArea && lacksCurrentConsents(profile)) ||
      needsOnboarding(user, profile, roles))) {
    const from = `${location.pathname}${searchWithoutOAuthCallback(location.pathname, location.search)}`;
    return <Navigate to="/onboarding" replace state={{ from }} />;
  }

  // An onboarded host without properties starts with guided setup when available, or first-property creation otherwise.
  if (
    isAuthenticated &&
    profile?.workspaceSubscriptionActive === true &&
    profile.rentalType &&
    needsFirstProperty(user, profile, roles, location.pathname)
  ) {
    if (flagsLoading) return <LoadingScreen message={t('shared.loading.defaultMessage')} />;
    if (flags.octorateOnboarding && profile.rentalType !== 'LongTerm') {
      if (location.pathname.replace(/\/+$/, '') === '/app/short-rent') {
        return <Navigate to={ONBOARDING_PLAN_PATH} replace />;
      }
      return <Outlet />;
    }
    return <Navigate to={getFirstPropertyRoute(profile.rentalType)} replace />;
  }

  return <Outlet />;
}
