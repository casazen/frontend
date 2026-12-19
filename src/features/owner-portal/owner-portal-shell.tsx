import { ResidentNavigation } from '@/components/layout/resident-navigation';
import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { BedDouble, Building2, CalendarDays, FileStack, FolderOpen, LayoutDashboard, LogOut, Mail, ReceiptText, UsersRound } from 'lucide-react';
import { SkipLink } from '@/components/layout/skip-link';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useAuth } from '@/hooks/use-auth';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import '@/styles/resident-portals.css';
import { useSeoMeta } from '@/lib/seo-meta';
import { clearOwnerPortalCache, useCanManageOwnerContacts } from '@/queries/ownerPortal';
import { ownerPortalPaths } from './paths';
import { NewBadge, OwnerBottomBar, OwnerUserMenu } from './owner-portal-layout';
import { ownerNavItems, useBookingsNewBadge, useOwnerAgencyLine, useOwnerPortalLayout } from './owner-portal-layout-model';

const MAIN_ID = 'owner-portal-main';

const linkClass = 'resident-link min-h-11';

export function OwnerPortalShell() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const canManageContacts = useCanManageOwnerContacts();
  const { flags } = useFeatureFlags();
  const bookingsOpen = isFeatureEnabled(flags, 'ownerBookingNet') && isFeatureEnabled(flags, 'agencyTier');
  const issuedDocumentsOpen = isFeatureEnabled(flags, 'fiscalDocumentIssuance') && isFeatureEnabled(flags, 'agencyTier');
  const layout = useOwnerPortalLayout();
  const agencyLine = useOwnerAgencyLine(layout);
  const showNewBadge = useBookingsNewBadge(layout && bookingsOpen);
  useSeoMeta({ title: t('ownerPortal.shell.pageTitle'), noindex: true });

  useEffect(() => () => clearOwnerPortalCache(queryClient), [queryClient]);

  const signOut = () => {
    clearOwnerPortalCache(queryClient);
    logout();
  };

  if (layout) {
    const items = ownerNavItems({ bookingsOpen, issuedDocumentsOpen, canManageContacts });
    return (
      <div className="resident-shell resident-shell--owner" data-layout="mockup">
        <SkipLink targetId={MAIN_ID} />
        <header className="resident-rail">
          <div className="resident-rail__inner">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <p className="resident-title"><Building2 aria-hidden="true" />{t('ownerPortal.shell.title')}</p>
              <div className="lg:hidden">
                <OwnerUserMenu agencyLine={agencyLine} onSignOut={signOut} compact />
              </div>
            </div>
            <div className="hidden lg:block">
            <nav aria-label={t('ownerPortal.shell.nav.label')} className="resident-nav" data-testid="owner-nav">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.key} to={item.to} end={item.end} className={linkClass} data-testid={item.key === 'bookings' ? 'owner-nav-bookings' : undefined}>
                    <Icon aria-hidden="true" />{t(item.labelKey)}
                    {item.key === 'bookings' && showNewBadge ? <NewBadge /> : null}
                  </NavLink>
                );
              })}
              <Button type="button" variant="outline" className="mt-2 min-h-11 justify-start bg-card" onClick={signOut} data-testid="owner-sign-out">
                <LogOut aria-hidden="true" className="size-4" />
                {t('ownerPortal.shell.signOut')}
              </Button>
            </nav>
            </div>
          </div>
        </header>
        <div className="min-w-0">
          <div className="hidden min-h-16 items-center justify-end gap-4 border-b border-[var(--resident-line)] bg-white px-[var(--workspace-gutter)] lg:flex" data-testid="owner-topbar">
            {agencyLine ? <span className="min-w-0 break-words text-xs text-muted-foreground" data-testid="owner-agency-line">{agencyLine}</span> : null}
            <OwnerUserMenu agencyLine={null} onSignOut={signOut} />
          </div>
          <main id={MAIN_ID} tabIndex={-1} className="resident-main pb-24 focus:outline-none lg:pb-[var(--workspace-gutter)]">
            <Outlet />
          </main>
        </div>
        <OwnerBottomBar items={items} showNewBadge={showNewBadge} />
      </div>
    );
  }

  return (
    <div className="resident-shell resident-shell--owner">
      <SkipLink targetId={MAIN_ID} />
      <header className="resident-rail">
        <div className="resident-rail__inner">
          <p className="resident-title"><Building2 aria-hidden="true" />{t('ownerPortal.shell.title')}</p>
          <ResidentNavigation label={t('ownerPortal.shell.nav.label')} testId="owner-nav">
            <NavLink to={ownerPortalPaths.home} end className={linkClass}>
              <LayoutDashboard aria-hidden="true" />{t('ownerPortal.shell.nav.home')}
            </NavLink>
            <NavLink to={ownerPortalPaths.calendar()} className={linkClass}>
              <CalendarDays aria-hidden="true" />{t('ownerPortal.shell.nav.calendar')}
            </NavLink>
            {bookingsOpen ? (
              <NavLink to={ownerPortalPaths.bookings} className={linkClass} data-testid="owner-nav-bookings">
                <BedDouble aria-hidden="true" />{t('ownerPortal.shell.nav.bookings')}
              </NavLink>
            ) : null}
            <NavLink to={ownerPortalPaths.accounting} className={linkClass}>
              <ReceiptText aria-hidden="true" />{bookingsOpen ? t('ownerPortal.shell.nav.statements') : t('ownerPortal.shell.nav.accounting')}
            </NavLink>
            <NavLink to={ownerPortalPaths.documents} className={linkClass}>
              <FolderOpen aria-hidden="true" />{t('ownerPortal.shell.nav.documents')}
            </NavLink>
            {issuedDocumentsOpen ? (
              <NavLink to={ownerPortalPaths.issuedDocuments} className={linkClass}>
                <FileStack aria-hidden="true" />{t('ownerPortal.shell.nav.issuedDocuments')}
              </NavLink>
            ) : null}
            <NavLink to={ownerPortalPaths.messages} className={linkClass}>
              <Mail aria-hidden="true" />{t('ownerPortal.shell.nav.messages')}
            </NavLink>
            {canManageContacts ? (
              <NavLink to={ownerPortalPaths.contacts} className={linkClass}>
                <UsersRound aria-hidden="true" />{t('ownerPortal.shell.nav.contacts')}
              </NavLink>
            ) : null}
            <Button type="button" variant="outline" className="min-h-11 justify-start bg-card" onClick={signOut} data-testid="owner-sign-out">
              <LogOut aria-hidden="true" className="size-4" />
              {t('ownerPortal.shell.signOut')}
            </Button>
          </ResidentNavigation>
        </div>
      </header>
      <main id={MAIN_ID} tabIndex={-1} className="resident-main focus:outline-none">
        <Outlet />
      </main>
    </div>
  );
}
