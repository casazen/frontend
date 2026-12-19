import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { AppShellLayout } from '@/components/layout/app-shell-layout';
import { ReservedPage } from '@/components/auth/reserved-page';
import type { AppContextKey } from '@/config/route-manifest';
import { AgencyLogoProvider } from '@/features/bookings/components/agency-logo-provider';
import { WorkspaceFeatureFlags } from '@/contexts/workspace-feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { pickSettingsContext } from './settings-context';
import { canManageSettings, settingsFrameContext, settingsPathOutsideHub } from './settings-access';
import { administrationPathForSettings } from './legacy-settings-redirects';

/**
 * `/app/settings` is drawn in the shell of the administration, whatever area the user came from. With `unifiedNavigation` off
 * the address leads to the settings of today.
 */
export function SettingsLayout() {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const { flags, isLoading } = useFeatureFlags();
  const { isReady, contexts, activeContext, hasPermission, getDefaultRoute } = useWorkspace();
  if (isLoading || !isReady) return <LoadingScreen message={t('shared.auth.loadingWorkspace')} />;
  const available = contexts.map((item) => item.contextKey);
  const workArea: AppContextKey | null = pickSettingsContext(available, activeContext);
  if (!workArea) return <Navigate to={contexts.length ? contexts[0].defaultRoute : '/app/no-access'} replace />;
  if (!flags.unifiedNavigation) {
    return <Navigate to={workArea === 'account' ? '/app/account/settings' : `/app/${workArea}/settings`} replace />;
  }
  const administration = administrationPathForSettings(pathname, search, available);
  if (administration) return <Navigate to={administration} replace />;
  if (!canManageSettings(hasPermission)) {
    const elsewhere = settingsPathOutsideHub(pathname, search, workArea, available);
    if (elsewhere) return <Navigate to={elsewhere} replace />;
    return (
      <SettingsShell area={workArea}>
        <ReservedPage contextKey={workArea} homePath={getDefaultRoute(workArea)} />
      </SettingsShell>
    );
  }
  return (
    <SettingsShell area={settingsFrameContext(available, workArea)}>
      <Outlet />
    </SettingsShell>
  );
}

function SettingsShell({ area, children }: { area: AppContextKey; children: React.ReactNode }) {
  return (
    <>
      <WorkspaceFeatureFlags area={area}>
        <AgencyLogoProvider>
          <AppShellLayout contextKey={area}>{children}</AppShellLayout>
        </AgencyLogoProvider>
      </WorkspaceFeatureFlags>
      <ScrollRestoration />
    </>
  );
}
