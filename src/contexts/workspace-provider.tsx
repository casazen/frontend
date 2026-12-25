import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { contextsApi, type ContextBootstrapDto } from '@/api/contexts';
import { AREA_ORDER } from '@/config/areas';
import { getDefaultRoute, type AppContextKey } from '@/config/route-manifest';
import { AGENTS_WRITE_PERMISSION } from '@/features/agents/agents-paths';
import { isGuidedDemo } from '@/lib/guided-demo/session';
import { getDemoUser, isDemoMode } from '@/config/demo.config';
import { useAuth } from '@/hooks/use-auth';
import { isAccountInactiveError } from '@/lib/api-errors';
import { isOrgBillingAdmin, ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { getFirstOpenablePage } from '@/routes/context-home';
import {
  deriveContextsFromAccessToken,
  deriveContextsFromRoles,
  getUserRoles,
  type UserWithRoles,
} from '@/lib/auth-roles';
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  LEGACY_ACTIVE_LAYER_STORAGE_KEY,
  WorkspaceContext,
} from './workspace-context';

function readStoredContext(): AppContextKey | null {
  const stored = localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY);
  if (stored === 'short-rent' || stored === 'long-rent' || stored === 'admin' || stored === 'supplier' || stored === 'account') {
    return stored;
  }

  const legacy = localStorage.getItem(LEGACY_ACTIVE_LAYER_STORAGE_KEY);
  if (legacy === 'short-stay') {
    return 'short-rent';
  }
  if (legacy === 'long-term') {
    return 'long-rent';
  }
  return null;
}

function isKnownContext(context: ContextBootstrapDto): boolean {
  return AREA_ORDER.includes(context.contextKey) &&
    (context.contextKey !== 'admin' || context.roleKey === 'platform_admin');
}

function resolveActiveContext(
  available: ContextBootstrapDto[],
  preferred: AppContextKey | null | undefined,
): AppContextKey | null {
  const stored = readStoredContext();
  const candidate = preferred ?? stored;
  if (candidate && available.some((c) => c.contextKey === candidate)) {
    return candidate;
  }
  return available[0]?.contextKey ?? null;
}

const AREAS_WITH_THEIR_OWN_HOME: readonly AppContextKey[] = ['account', 'long-rent'];

/**
 * The backend names one home for every role of two areas, and it is not always one the role may open. `/app/account` is open only
 * to the owner and the administrators: the accountant and the property manager hold other permissions of the context. And
 * `/app/long-rent/leases` is the list of leases, while the home of Affitti lunghi is the Panoramica `/app/long-rent` since LR-05
 * (and a collaborator who holds only the properties cannot open either). The home of the area is the first page of its menu that
 * the role may open (AM-04, decision AM-D26), the profile of the area for a role the menu gives nothing.
 */
function withAreaHomes(contexts: ContextBootstrapDto[]): ContextBootstrapDto[] {
  return contexts.map((context) => {
    if (!AREAS_WITH_THEIR_OWN_HOME.includes(context.contextKey)) return context;
    const home = getFirstOpenablePage(context.contextKey, (_, permission) => context.permissions.includes(permission), {});
    return home ? { ...context, defaultRoute: home } : context;
  });
}

function arrangeContexts(contexts: ContextBootstrapDto[]): ContextBootstrapDto[] {
  const withHome = withAreaHomes(contexts);
  return [
    ...withHome.filter((context) => context.contextKey !== 'account'),
    ...withHome.filter((context) => context.contextKey === 'account'),
  ];
}

function applyResolvedContext(
  available: ContextBootstrapDto[],
  preferred: AppContextKey | null | undefined,
  setContexts: (contexts: ContextBootstrapDto[]) => void,
  setActiveContextState: (context: AppContextKey | null) => void,
) {
  const arranged = arrangeContexts(available);
  setContexts(arranged);
  const resolved = resolveActiveContext(arranged, preferred);
  setActiveContextState(resolved);
  if (resolved) {
    localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, resolved);
  }
}

async function resolveContextsFromAuth(
  authUser: UserWithRoles,
  getAccessToken: () => Promise<string | undefined>,
): Promise<ContextBootstrapDto[]> {
  let fallback = deriveContextsFromRoles(authUser);
  if (fallback.length === 0) {
    try {
      const token = await getAccessToken();
      fallback = deriveContextsFromAccessToken(token);
    } catch (tokenError) {
      console.warn('[Workspace] Could not read roles from access token', tokenError);
    }
  }
  // Only the authenticated /me/contexts response can open the staff console. An old ID
  // token or a failed bootstrap must never restore staff access on the client.
  return fallback.filter((context) => context.contextKey !== 'admin');
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading: authLoading, getAccessToken } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const roleSignature = useMemo(() => {
    const authUser = isDemoMode ? getDemoUser() : user;
    return getUserRoles(authUser).slice().sort().join('|');
  }, [user]);
  const [contexts, setContexts] = useState<ContextBootstrapDto[]>([]);
  const [activeContext, setActiveContextState] = useState<AppContextKey | null>(readStoredContext);
  // Hide the previous account's routes immediately while a new identity or role set is loading.
  const sessionKey = JSON.stringify([user && 'sub' in user ? user.sub : null, roleSignature]);
  const [readySession, setReadySession] = useState<string | null>(null);
  const isReady = readySession === sessionKey && (isDemoMode || (isAuthenticated && !authLoading));

  useEffect(() => {
    if (!isDemoMode && (authLoading || !isAuthenticated)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the areas of the previous sign-in must not stay ready while the session is loading or gone
      setReadySession(null);
      return;
    }

    let mounted = true;

    const loadContexts = async () => {
      const authUser: UserWithRoles = { roles: roleSignature ? roleSignature.split('|') : [] };

      if (isDemoMode) {
        const derived = deriveContextsFromRoles(authUser);
        // The tour only reads, except for the agents: a job can be tried from the words to the result, and what changes stays in the page.
        const fallback = isGuidedDemo() ? derived.map((context) => ({
          ...context, permissions: context.permissions.filter((permission) => permission.endsWith('.read') || permission === AGENTS_WRITE_PERMISSION),
        })) : derived;
        if (!mounted) return;
        setContexts(fallback);
        const stored = readStoredContext();
        const resolved = fallback.some((c) => c.contextKey === stored)
          ? stored
          : fallback[0]?.contextKey ?? null;
        setActiveContextState(resolved);
        if (resolved) {
          localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, resolved);
        }
        setReadySession(sessionKey);
        return;
      }

      try {
        const bootstrap = await contextsApi.getContexts();
        if (!mounted) return;
        let loaded = (bootstrap.contexts ?? []).filter(isKnownContext);
        if (loaded.length === 0) {
          loaded = await resolveContextsFromAuth(authUser, getAccessToken);
          if (!mounted) return;
        }
        applyResolvedContext(loaded, bootstrap.lastUsedContextKey, setContexts, setActiveContextState);
        if (loaded.length > 0) {
          sessionStorage.removeItem('cz-empty-workspace-recovery-attempted');
        }
      } catch (error) {
        if (!mounted) return;
        if (isAccountInactiveError(error)) {
          applyResolvedContext([], null, setContexts, setActiveContextState);
          return;
        }
        console.warn('[Workspace] GET /api/me/contexts failed — using JWT fallback', error);
        const fallback = await resolveContextsFromAuth(authUser, getAccessToken);
        if (!mounted) return;
        applyResolvedContext(fallback, readStoredContext(), setContexts, setActiveContextState);
      } finally {
        if (mounted) {
          setReadySession(sessionKey);
        }
      }
    };

    void loadContexts();
    return () => {
      mounted = false;
    };
  }, [authLoading, getAccessToken, isAuthenticated, roleSignature, sessionKey]);

  const setActiveContext = useCallback(
    (contextKey: AppContextKey, navigateToDefault = true) => {
      if (!contexts.some((c) => c.contextKey === contextKey)) {
        return;
      }

      setActiveContextState((previous) => (previous === contextKey ? previous : contextKey));
      localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, contextKey);
      if (navigateToDefault) {
        const target = contexts.find((c) => c.contextKey === contextKey)?.defaultRoute ?? getDefaultRoute(contextKey);
        navigate(target, { replace: true });
      }
    },
    [contexts, navigate],
  );

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const appMatch = location.pathname.match(/^\/app\/(short-rent|long-rent|admin|supplier|account)(?:\/|$)/);
    if (appMatch) {
      const fromUrl = appMatch[1] as AppContextKey;
      if (!contexts.some((c) => c.contextKey === fromUrl)) {
        return;
      }

      // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL wins over the stored area, which is kept for the next visit
      setActiveContextState((previous) => (previous === fromUrl ? previous : fromUrl));
      localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, fromUrl);
    }
  }, [contexts, isReady, location.pathname]);

  const hasPermission = useCallback(
    (contextKey: AppContextKey, permission: string) => {
      const ctx = contexts.find((c) => c.contextKey === contextKey);
      if (!ctx) return false;
      if (!permission) return true;
      if (permission === ORG_BILLING_ADMIN_PERMISSION) return isOrgBillingAdmin(contexts);
      return ctx.permissions.includes(permission);
    },
    [contexts],
  );

  const getDefaultContextRoute = useCallback(
    (contextKey: AppContextKey) => contexts.find((c) => c.contextKey === contextKey)?.defaultRoute ?? getDefaultRoute(contextKey),
    [contexts],
  );

  const value = useMemo(
    () => ({
      contexts,
      activeContext,
      isReady,
      setActiveContext,
      hasPermission,
      getDefaultRoute: getDefaultContextRoute,
    }),
    [activeContext, contexts, getDefaultContextRoute, hasPermission, isReady, setActiveContext],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
