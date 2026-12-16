import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { matchPath, useLocation } from 'react-router-dom';
import { getManifestEntry, type AppContextKey } from '@/config/route-manifest';
import { isDemoMode } from '@/config/demo.config';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { arrivalsCapability } from './arrivals-capability';
import { AskContext, type AskRequest } from './ask-context';

const AskPanel = lazy(() => import('./ask-panel'));

interface Props {
  area: AppContextKey;
  userId: string | null;
  orgId: string | null;
  orgName: string | null;
  children: ReactNode;
}

function pageContext(pathname: string, search: string) {
  if (getManifestEntry(pathname)) return { bookingId: null, propertyId: new URLSearchParams(search).get('propertyId') || null };
  return {
    bookingId: matchPath('/app/short-rent/bookings/:id', pathname)?.params.id ?? null,
    propertyId:
      new URLSearchParams(search).get('propertyId') ||
      (matchPath({ path: '/app/short-rent/properties/:id', end: false }, pathname)?.params.id ?? null),
  };
}

export function AskProvider(props: Props) {
  const { aiAccess } = useFeatureFlags();
  return aiAccess === false ? <>{props.children}</> : <ActiveAskProvider {...props} />;
}

function ActiveAskProvider({ area, userId, orgId, orgName, children }: Props) {
  const { contexts, hasPermission, isReady } = useWorkspace();
  const { flags } = useFeatureFlags();
  const location = useLocation();
  const areaContext = contexts.find((entry) => entry.contextKey === area);
  const signedIn = Boolean(userId && orgId && isReady && areaContext);
  const canReadArrivals = Boolean(
    signedIn && area === arrivalsCapability.area && hasPermission(area, arrivalsCapability.permission),
  );
  const canChange = Boolean(
    signedIn && !isDemoMode && area === 'short-rent' && flags.askActions && hasPermission(area, 'property.write'),
  );
  const portal = Boolean(canChange && flags.guestPortal && hasPermission(area, 'guestportal.manage'));
  const drafts = useMemo(() => ({ portal, property: canChange }), [portal, canChange]);
  const { bookingId, propertyId } = pageContext(location.pathname, location.search);
  const scope = JSON.stringify([
    isDemoMode,
    userId,
    orgId,
    area,
    areaContext?.roleKey,
    areaContext?.permissions,
    canReadArrivals,
    portal,
    canChange,
    bookingId,
    propertyId,
    location.key,
  ]);
  const [session, setSession] = useState<{ scope: string; request: AskRequest; opener: HTMLElement } | null>(null);
  if (session && session.scope !== scope) setSession(null);

  return (
    <AskContext.Provider
      value={{ canReadArrivals, drafts, open: (request, opener) => setSession({ scope, request, opener }) }}
    >
      {children}
      {session?.scope === scope && (
        <Suspense
          fallback={
            <div className="fixed right-4 top-[var(--header-height)] z-50 rounded-md border bg-card p-3 shadow-sm">
              <Spinner size="sm" />
            </div>
          }
        >
          <AskPanel
            area={area}
            orgName={orgName}
            propertyId={propertyId}
            bookingId={bookingId}
            scope={scope}
            canReadArrivals={canReadArrivals}
            drafts={drafts}
            request={session.request}
            opener={session.opener}
            onClose={() => setSession(null)}
          />
        </Suspense>
      )}
    </AskContext.Provider>
  );
}
