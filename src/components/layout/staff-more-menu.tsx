import { useId, useState, type ReactNode } from 'react';
import { Compass, Languages, LogOut, SlidersHorizontal, User, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getArea } from '@/config/areas';
import { getContextNav, type RouteManifestEntry } from '@/config/route-manifest';
import { useAuth } from '@/hooks/use-auth';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { NavCounts } from '@/hooks/use-nav-counts';
import { useWorkspace } from '@/hooks/use-workspace';
import { profilePathForContext } from '@/lib/profile-path';
import { cn, getInitials } from '@/lib/utils';
import { useAppShell } from './app-shell-context';
import { AreaSwitcher } from './area-switcher';
import { GroupedNavLinks, NavListRows } from './grouped-nav-links';
import { LanguageSwitcher } from './language-switcher';
import { MenuSearch } from './menu-search';
import { NAV_GROUP_LABEL, NAV_LIST, NAV_LIST_ROW, NAV_LIST_TILE } from './nav-list-styles';
import { WorkspaceViewDialog } from './workspace-view-dialog';

function RowContent({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <>
      <span className={NAV_LIST_TILE}><Icon className="size-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </>
  );
}

interface StaffMoreMenuProps {
  matchEntries: RouteManifestEntry[];
  counts: NavCounts;
  organizationName: string | null;
  onNavigate: () => void;
}

/**
 * What «Altro» holds in the staff console: who is signed in, the search and every page of the console (those of the bar too) as lists with their counters, then the settings,
 * the guide, the profile, the language and «Esci». The other areas keep the tiles.
 */
export function StaffMoreMenu({ matchEntries, counts, organizationName, onNavigate }: StaffMoreMenuProps) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpenPath = useCommercialRouteAccess();
  const shell = useAppShell();
  const [customizing, setCustomizing] = useState(false);
  const otherId = useId();
  const nav = getContextNav('admin', hasPermission, flags, { canOpenPath });
  const area = t(getArea('admin').nameKey);
  const displayName = user?.name || user?.email || '';

  return (
    <>
      {user ? (
        <div className="flex items-center gap-3 pb-3" data-testid="sheet-account">
          <Avatar className="size-10">
            <AvatarImage src={user.picture} alt="" />
            <AvatarFallback>{getInitials(displayName || 'U')}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{area} · {t('admin.dashboard.role')}</p>
          </div>
        </div>
      ) : null}
      {contexts.length > 1 ? <div className="pb-3"><AreaSwitcher contextKey="admin" organizationName={organizationName} /></div> : null}
      <nav aria-label={t('nav.menuLabel', { area })}>
        <MenuSearch entries={matchEntries} counts={counts} label={t('nav.searchStaff')} onNavigate={onNavigate}>
          <GroupedNavLinks nav={{ ...nav, footer: [] }} matchEntries={matchEntries} variant="list" counts={counts} onNavigate={onNavigate} />
          <div role="group" aria-labelledby={otherId} className="pt-5" data-testid="nav-group-footer">
            <p id={otherId} className={NAV_GROUP_LABEL}>{t('nav.more')}</p>
            <ul className={NAV_LIST}>
              <NavListRows entries={nav.footer} matchEntries={matchEntries} counts={counts} onNavigate={onNavigate} />
              <li><Link to="/app/admin/help" onClick={onNavigate} className={NAV_LIST_ROW}><RowContent icon={Compass}>{t('guide.button')}</RowContent></Link></li>
              {user ? <li><Link to={profilePathForContext('admin')} onClick={onNavigate} className={NAV_LIST_ROW}><RowContent icon={User}>{t('shared.userMenu.profile')}</RowContent></Link></li> : null}
              <li className={cn(NAV_LIST_ROW, 'text-foreground')}><RowContent icon={Languages}>{t('language.label')}</RowContent><LanguageSwitcher /></li>
              {shell?.viewKey ? <li><button type="button" onClick={() => setCustomizing(true)} className={NAV_LIST_ROW}><RowContent icon={SlidersHorizontal}>{t('workspaceView.title')}</RowContent></button></li> : null}
              {user ? <li><button type="button" onClick={logout} className={NAV_LIST_ROW}><RowContent icon={LogOut}>{t('shared.userMenu.logout')}</RowContent></button></li> : null}
            </ul>
          </div>
        </MenuSearch>
      </nav>
      {customizing && shell?.viewKey ? <WorkspaceViewDialog viewKey={shell.viewKey} contextKey={shell.contextKey} onClose={() => setCustomizing(false)} /> : null}
    </>
  );
}
