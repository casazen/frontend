import { Navigate, Outlet, ScrollRestoration } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { AppShellLayout } from '@/components/layout/app-shell-layout';
import type { AppContextKey } from '@/config/route-manifest';
import { AgencyLogoProvider } from '@/features/bookings/components/agency-logo-provider';
import { WorkspaceFeatureFlags } from '@/contexts/workspace-feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { pickSettingsContext } from './settings-context';

/**
 * `/app/settings` has no area in its address: it is drawn in the shell of the area the user works in, so the sidebar does not
 * change when the user opens Impostazioni. With `unifiedNavigation` off the address leads to the settings of today.
 */
export function SettingsLayout() {
  const { t } = useTranslation();
  const { flags, isLoading } = useFeatureFlags();
  const { isReady, contexts, activeContext } = useWorkspace();
  if (isLoading || !isReady) return <LoadingScreen message={t('shared.auth.loadingWorkspace')} />;
  const contextKey: AppContextKey | null = pickSettingsContext(contexts.map((item) => item.contextKey), activeContext);
  if (!contextKey) return <Navigate to={contexts.length ? contexts[0].defaultRoute : '/app/no-access'} replace />;
  if (!flags.unifiedNavigation) {
    return <Navigate to={contextKey === 'account' ? '/app/account/settings' : `/app/${contextKey}/settings`} replace />;
  }
  return (
    <>
      <WorkspaceFeatureFlags area={contextKey}>
        <AgencyLogoProvider>
          <AppShellLayout contextKey={contextKey}>
            <Outlet />
          </AppShellLayout>
        </AgencyLogoProvider>
      </WorkspaceFeatureFlags>
      <ScrollRestoration />
    </>
  );
}
