import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import '@/config/detail-kinds';
import type { AppContextKey } from '@/config/route-manifest';
import { useCurrentUser } from '@/queries/use-users';
import { useUiStore } from '@/store/ui-store';
import { cn } from '@/lib/utils';
import { CommandPaletteProvider } from '@/components/shared/command-palette/command-palette-provider';
import { flowsSource } from '@/components/shared/command-palette/sources/flows';
import { combineRemoteSources } from '@/components/shared/command-palette/sources/combined';
import { manualSource } from '@/components/shared/command-palette/sources/manual';
import { serverSearchSource } from '@/components/shared/command-palette/sources/server';
import { CommandPaletteTrigger } from '@/components/shared/command-palette/command-palette-trigger';
import { AlertPopup } from '@/components/shared/alert-popup';
import { DemoBanner } from '@/components/shared/demo-banner';
import { DetailDrawerHost } from '@/components/shared/detail-drawer/detail-drawer-host';
import { ComplianceDrawerReturn } from '@/features/compliance/compliance-drawer/compliance-drawer-welcome';
import { SupplierSuspendedBanner } from '@/features/supplier/components/supplier-suspended-banner';
import { AppShellContext, workspaceViewKey } from './app-shell-context';
import { BottomNav } from './bottom-nav';
import { ContextSidebar } from './context-sidebar';
import { FirstRunWizard } from '@/features/guide/first-run-wizard';
import { GuideBanner } from '@/features/guided-path/guide-banner';
import { GuideButton } from '@/features/guide/guide-panel';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { AskProvider } from '@/features/assistant/ask/ask-provider';
import { AgentsHost } from '@/features/agents/agents-host';
import { AutomationHost } from '@/features/automation/automation-host';
import { AskCasaZenButton } from '@/features/assistant/ask/ask-trigger';
import { Header } from './header';
import { LegalConsentsNotice } from './legal-consents-notice';
import { MoreSheet } from './more-sheet';
import { hasPhoneTitle, isPropertiesSection } from './properties-section';
import { RouteFocus } from './route-focus';
import { SkipLink } from './skip-link';

const MAIN_CONTENT_ID = 'main-content';

const HEADER_HEIGHT = 'var(--header-height)';

const PALETTE_REMOTE_SOURCE = combineRemoteSources(serverSearchSource, flowsSource, manualSource);

interface AppShellLayoutProps {
  contextKey: AppContextKey;
  navigationContext?: AppContextKey;
  children: React.ReactNode;
}

/**
 * The shell of every area (short-rent, long-rent, supplier, admin), mounted once by `ContextLayout` around the page of
 * the route (UI-03): skip link, sidebar, mobile menu, header, content region and bottom bar. Changing page only changes
 * the children, so the header and the menus are not mounted again.
 *
 * The window scrolls (not an inner region): the header and the sidebar are sticky, the bottom bar is fixed, and the
 * minimum height is dynamic (`dvh`) so that the browser bars of a phone do not leave a gap. On desktop, a direct child
 * of `main` with `data-app-viewport` can use the remaining height under the header and scroll its own panes.
 */
export function AppShellLayout({ contextKey, navigationContext: requestedNavigation, children }: AppShellLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);
  const { org, user } = useCurrentUser();
  const staff = contextKey === 'admin';
  const { pathname } = useLocation();
  const titleInBar = isPropertiesSection(pathname) || hasPhoneTitle(pathname);
  const navigationContext = staff ? contextKey : requestedNavigation ?? contextKey;
  const organizationName = staff ? null : org?.name ?? null;
  const orgId = staff ? null : org?.id ?? null;
  const viewKey = user?.id ? workspaceViewKey(user.id, orgId, contextKey) : undefined;
  const compact = useUiStore(state => viewKey ? state.workspaceViews[viewKey]?.compact : false);
  const shell = useMemo(() => ({ contextKey, viewKey }), [contextKey, viewKey]);
  const mobilePrimaryVisible = useUiStore((state) => state.mobilePrimaryVisible);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingTop;
    root.style.scrollPaddingTop = HEADER_HEIGHT;
    return () => {
      root.style.scrollPaddingTop = previous;
    };
  }, []);

  return (
    <AppShellContext.Provider value={shell}>
      <AskProvider area={contextKey} userId={user?.id ?? null} orgId={orgId} orgName={organizationName}>
        <CommandPaletteProvider contextKey={navigationContext} userId={user?.id ?? null} remoteSource={PALETTE_REMOTE_SOURCE}>
          <SkipLink targetId={MAIN_CONTENT_ID} />
          <div className="flex min-h-dvh" data-testid="app-shell" data-context={contextKey} data-density={compact ? 'compact' : undefined}>
            <ContextSidebar contextKey={navigationContext} organizationName={organizationName} />
            <MoreSheet contextKey={navigationContext} organizationName={organizationName} />
            <div className="flex min-w-0 flex-1 flex-col lg:has-[>main>[data-app-viewport]]:h-dvh">
              {!staff && <DemoBanner />}
              <Header
                search={(
                  <div className="flex items-center gap-1 md:gap-3">
                    <CommandPaletteTrigger contextKey={navigationContext} className="min-w-0 md:flex-1" />
                    {!staff && <AskCasaZenButton />}
                  </div>
                )}
                notifications={<NotificationBell />}
                help={!staff && <GuideButton />}
              />
              <main
                id={MAIN_CONTENT_ID}
                ref={mainRef}
                tabIndex={-1}
                className={cn(
                  'flex min-w-0 flex-1 flex-col px-[var(--workspace-gutter)] pt-[var(--workspace-gutter)] pb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] outline-none md:pb-[var(--workspace-gutter)]',
                  'lg:has-[>[data-app-viewport]]:min-h-0 lg:has-[>[data-app-viewport]]:overflow-y-auto',
                  titleInBar && 'max-md:pt-2.5',
                  mobilePrimaryVisible &&
                    'max-md:pb-[calc(var(--bottom-nav-height)+var(--mobile-primary-height)+env(safe-area-inset-bottom))]',
                )}
              >
                {contextKey === 'supplier' ? <SupplierSuspendedBanner /> : null}
                {!staff && <LegalConsentsNotice />}
                {/* The way back from the Cassetto Compliance (CHK-15): puts the host back where they left and says «Bentornato». Nothing on the page otherwise. */}
                {!staff && <ComplianceDrawerReturn />}
                {!staff && <GuideBanner />}
                {children}
              </main>
              <BottomNav contextKey={navigationContext} />
            </div>
          </div>
          <RouteFocus mainRef={mainRef} />
          {!staff && <DetailDrawerHost />}
          {!staff && <AlertPopup />}
          {navigationContext === 'short-rent' ? <FirstRunWizard /> : null}
          {navigationContext === 'short-rent' ? <AutomationHost /> : null}
          {navigationContext === 'short-rent' || navigationContext === 'account' ? <AgentsHost /> : null}
        </CommandPaletteProvider>
      </AskProvider>
    </AppShellContext.Provider>
  );
}
