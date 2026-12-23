import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { getArea } from '@/config/areas';
import { getContextNav, getNavMatchEntries, type AppContextKey } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useNavCounts } from '@/hooks/use-nav-counts';
import { useUiStore } from '@/store/ui-store';
import { cn } from '@/lib/utils';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { MenuSearch } from './menu-search';
import { AreaSwitcher } from './area-switcher';
import { FooterNavLinks, GroupedNavLinks } from './grouped-nav-links';
import { useRailTooltip } from './rail-tooltip';

interface ContextSidebarProps {
  contextKey: AppContextKey;
  organizationName?: string | null;
}

function CollapseToggle({ collapsed, label, onToggle }: { collapsed: boolean; label: string; onToggle: () => void }) {
  const { triggerProps, tooltip } = useRailTooltip(label, collapsed);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        data-testid="sidebar-collapse-toggle"
        className={cn(
          'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
          collapsed && 'justify-center px-0',
        )}
        {...triggerProps}
      >
        <ToggleIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className={cn(collapsed && 'sr-only')}>{label}</span>
      </button>
      {tooltip}
    </>
  );
}

/**
 * The sidebar of an area (UI-04a): the area switcher, the menu (labelled groups of at most seven entries, "Altro", the
 * counters) and the button that reduces it to the icons, which the browser remembers. The name, the icon and the footer
 * line of the area come from `config/areas.ts`, the entries from the route manifest.
 *
 * On a tablet (from `md` to `lg`, UI-04b) it is always the rail of icons, so that the page keeps the width: there is no
 * button, the choice is the window's. Whether the user reduced it or the window is narrow, the names of the icons show as
 * a tooltip next to them, on hover and on keyboard focus.
 */
export function ContextSidebar({ contextKey, organizationName = null }: ContextSidebarProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const { pathname, search } = useLocation();
  const checkInLayout = flags.checkInFollowUp && (pathname === '/app/short-rent' ||
    (pathname.startsWith('/app/short-rent/bookings/') && new URLSearchParams(search).get('tab') === 'guest'));
  const isTablet = useMediaQuery(TABLET_QUERY);
  const reducedByUser = useUiStore((state) => state.sidebarCollapsed);
  const toggleCollapsed = useUiStore((state) => state.toggleSidebarCollapsed);
  const compactRail = useUiStore((state) => state.compactRail);
  const collapsed = reducedByUser || isTablet || compactRail;

  const area = getArea(contextKey);
  const permissionCheck = (ctx: AppContextKey, permission: string) => hasPermission(ctx, permission);
  const canOpenPath = useCommercialRouteAccess();
  const nav = getContextNav(contextKey, permissionCheck, flags, { canOpenPath });
  const matchEntries = getNavMatchEntries(contextKey, permissionCheck, flags, canOpenPath);
  const counts = useNavCounts(matchEntries);

  return (
    <aside
      role="complementary"
      aria-label={t('shell.mainNavigation')}
      data-collapsed={collapsed}
      data-nav={flags.unifiedNavigation ? 'unified' : undefined}
      className={cn(
        'workspace-rail',
        'sticky top-0 hidden h-dvh shrink-0 flex-col self-start border-r bg-card transition-[width] duration-200 motion-reduce:transition-none md:flex',
        collapsed ? 'w-[4.5rem]' : checkInLayout ? 'w-[17.5rem]' : 'w-64',
      )}
    >
      {/* The brand, as tall as the header of the shell so that the two lines meet; the mark alone when reduced. */}
      <div className={cn('flex h-[var(--header-height)] shrink-0 items-center border-b', collapsed ? 'justify-center' : 'px-5')}>
        <CasaZenLogo tone="dark" collapsed={collapsed} size={collapsed ? 32 : 34} />
      </div>
      <div className="border-b p-3">
        <AreaSwitcher contextKey={contextKey} organizationName={organizationName} collapsed={collapsed} />
      </div>
      <nav
        aria-label={t('nav.menuLabel', { area: t(area.nameKey) })}
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
      >
        {collapsed ? (
          <GroupedNavLinks nav={nav} matchEntries={matchEntries} collapsed counts={counts} />
        ) : (
          <MenuSearch key={contextKey} entries={matchEntries} counts={counts}>
            <GroupedNavLinks nav={nav} matchEntries={matchEntries} counts={counts} />
          </MenuSearch>
        )}
      </nav>
      {nav.footer.length > 0 ? (
        <nav aria-label={t('nav.group.footer')} className="border-t px-3 py-2">
          <FooterNavLinks entries={nav.footer} matchEntries={matchEntries} collapsed={collapsed} counts={counts} />
        </nav>
      ) : null}
      {isTablet ? null : (
        <div className="flex flex-col gap-1 border-t p-3">
          <CollapseToggle
            collapsed={collapsed}
            label={collapsed ? t('nav.expand') : t('nav.collapse')}
            onToggle={toggleCollapsed}
          />
          {!collapsed && area.footerKey && (
            <p className="text-center text-xs tracking-wide text-muted-foreground">{t(area.footerKey)}</p>
          )}
        </div>
      )}
    </aside>
  );
}
