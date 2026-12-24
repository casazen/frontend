import { ArrowLeft, Compass, ShieldCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { UserMenu } from '@/components/auth/user-menu';
import { OrgBadge } from '@/components/org/org-badge';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { useUiStore } from '@/store/ui-store';
import { useAppShell } from './app-shell-context';
import { STAFF_PHONE_BAR_ID } from './use-staff-phone-bar';

interface HeaderProps {
  /**
   * Global search (UI-06, `CommandPaletteTrigger`), the notifications bell (UI-12) and the help centre (UI-08): the places
   * where they plug in. Each one is mounted only by who builds the function, and only when the function exists: a function
   * that is not there leaves nothing in the header, no empty box and no button that does nothing. The profile is always there.
   */
  search?: React.ReactNode;
  notifications?: React.ReactNode;
  help?: React.ReactNode;
}

function StaffPhoneTitle() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (pathname === '/app/admin') return <h1 className="truncate">{t('nav.dashboard')}</h1>;
  return (
    <>
      <div id={STAFF_PHONE_BAR_ID} className="flex min-w-0 flex-1 items-center gap-1 empty:hidden [&:not(:empty)+span]:hidden" />
      <span className="flex min-w-0 items-center gap-2">
        <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="truncate">{t('areas.admin.name')}</span>
      </span>
    </>
  );
}

export function Header({ search, notifications, help }: HeaderProps) {
  const { t } = useTranslation();
  const { isReady } = useWorkspace();
  const shell = useAppShell();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const phoneTitle = useUiStore((state) => state.phoneTitle);
  const phoneBack = useUiStore((state) => state.phoneBack);

  const phoneArea = isPhone ? shell?.contextKey : undefined;
  const staff = shell?.contextKey === 'admin';

  return (
    <header
      data-testid={isReady ? 'app-ready' : undefined}
      className="safe-area-top sticky top-0 z-40 flex h-[var(--header-height)] items-center gap-1 border-b bg-card px-2 md:gap-3 md:px-6"
    >
      {isPhone && phoneTitle && phoneBack ? (
        <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
          <Link to={phoneBack} aria-label={t('shared.back')} data-testid="header-phone-back">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        </Button>
      ) : null}
      {isPhone && phoneTitle ? (
        <span aria-hidden="true" className="min-w-0 flex-1 truncate pl-2 text-[17px] font-semibold" data-testid="header-phone-title">
          {phoneTitle}
        </span>
      ) : staff ? (
        <span className="flex min-w-0 flex-1 items-center gap-2 pl-2 font-semibold md:hidden">
          <StaffPhoneTitle />
        </span>
      ) : phoneArea ? <OrgBadge area={phoneArea} /> : null}
      {/* On a phone the staff finds the search, the guide and the account in «Altro»: the bar keeps the title and the bell. */}
      {search && !(staff && isPhone) ? (
        <div data-testid="header-search" className="min-w-0 max-w-2xl flex-[6] max-md:order-1 max-md:flex-none">
          {search}
        </div>
      ) : null}
      <div className="flex-1 max-md:hidden" />
      <div className="flex shrink-0 items-center gap-0 max-md:order-2 md:gap-2">
        {notifications}
        {staff ? (isPhone ? null :
          <Button asChild variant="ghost" size="sm" className="h-10 gap-2 px-2.5">
            <Link to="/app/admin/help" aria-label={t('admin.guide.title')} title={t('admin.guide.title')}>
              <Compass className="size-5" aria-hidden />
              <span className="hidden text-sm font-medium lg:inline">{t('guide.button')}</span>
            </Link>
          </Button>
        ) : help}
        {staff ? (
          <span className="hidden items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-sm font-medium text-primary-text md:flex">
            <ShieldCheck className="size-4" aria-hidden />
            {t('admin.dashboard.role')}
          </span>
        ) : phoneArea ? null : <OrgBadge />}
        {staff && isPhone ? null : <UserMenu />}
      </div>
    </header>
  );
}
