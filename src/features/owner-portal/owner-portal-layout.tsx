import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ellipsis, LogOut, UserRound } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { APP_LOCALES, useAppLocale } from '@/hooks/use-app-locale';
import { useAuth } from '@/hooks/use-auth';
import type { AppLocale } from '@/i18n/config';
import { cn, getInitials } from '@/lib/utils';
import { BOTTOM_KEYS, displayNameOf, type OwnerNavItem } from './owner-portal-layout-model';
import { ownerPortalPaths } from './paths';

export function NewBadge() {
  const { t } = useTranslation();
  return (
    <span className="ms-auto rounded-full bg-[var(--resident-active)] px-2 py-0.5 text-[0.6875rem] font-bold leading-4 text-white" data-testid="owner-nav-new">
      {t('ownerPortal.layout.newBadge')}
    </span>
  );
}

const ITEM_CLASS = 'min-h-11 gap-2 px-3';

export function OwnerUserMenu({ agencyLine, onSignOut, compact = false }: { agencyLine: string | null; onSignOut: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { locale, setLocale } = useAppLocale();
  const navigate = useNavigate();
  const name = displayNameOf(user);
  const shown = name || t('ownerPortal.layout.userMenu.fallbackName');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex min-h-11 min-w-11 items-center gap-2 rounded-full pe-1 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={t('ownerPortal.layout.userMenu.open', { name: shown })}
        data-testid="owner-user-menu"
      >
        <Avatar className="size-9">
          <AvatarFallback className="bg-[var(--resident-tint)] text-xs font-bold text-[var(--resident-active)]">{getInitials(shown)}</AvatarFallback>
        </Avatar>
        {compact ? null : <span className="max-w-[12rem] truncate">{shown}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72" data-testid="owner-user-menu-content">
        <div className="min-w-0 space-y-0.5 p-2">
          <p className="truncate text-sm font-medium">{shown}</p>
          {user?.email && user.email !== shown ? <p className="truncate text-xs text-muted-foreground">{user.email}</p> : null}
          {agencyLine ? <p className="break-words text-xs text-muted-foreground" data-testid="owner-user-menu-agency">{agencyLine}</p> : null}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t('ownerPortal.layout.userMenu.language')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={(value) => setLocale(value as AppLocale)}>
          {APP_LOCALES.map((option) => (
            <DropdownMenuRadioItem key={option.locale} value={option.locale} lang={option.locale} className={ITEM_CLASS} data-testid={`owner-locale-${option.locale}`}>
              {t(option.nameKey)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={ITEM_CLASS} onSelect={() => navigate(ownerPortalPaths.profile)} data-testid="owner-user-menu-profile">
          <UserRound aria-hidden="true" className="size-4" />
          {t('ownerPortal.layout.userMenu.profile')}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM_CLASS} onSelect={onSignOut} data-testid="owner-user-menu-sign-out">
          <LogOut aria-hidden="true" className="size-4" />
          {t('ownerPortal.shell.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const BAR_LINK = 'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[0.75rem] font-semibold leading-tight text-muted-foreground';

/**
 * The bar at the bottom of the phone (board 41·390): Panoramica, Prenotazioni, Distinte (Contabilità when Prenotazioni is off), Messaggi and «Altro», which opens the other
 * sections. Every section of the side rail is reachable from it; the language and the sign-out stay in the user menu.
 */
export function OwnerBottomBar({ items, showNewBadge }: { items: readonly OwnerNavItem[]; showNewBadge: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const bar = items.filter((item) => BOTTOM_KEYS.includes(item.key));
  const more = items.filter((item) => !BOTTOM_KEYS.includes(item.key));
  const moreActive = more.some((item) => pathname.startsWith(item.to.replace(/\/$/, '')));

  return (
    <nav
      aria-label={t('ownerPortal.layout.bottomNav.label')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--resident-line)] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      data-testid="owner-bottom-nav"
    >
      <ul className="flex">
        {bar.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.key} className="flex min-w-0 flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn(BAR_LINK, isActive && 'text-[var(--resident-active)]')}
                data-testid={`owner-bottom-${item.key}`}
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="size-5" />
                  {item.key === 'bookings' && showNewBadge ? <span className="absolute -end-1.5 -top-1 size-2 rounded-full bg-[var(--resident-active)]" aria-hidden="true" /> : null}
                </span>
                <span className="max-w-full truncate">{t(item.shortLabelKey ?? item.labelKey)}</span>
                {item.key === 'bookings' && showNewBadge ? <span className="sr-only">{t('ownerPortal.layout.newBadge')}</span> : null}
              </NavLink>
            </li>
          );
        })}
        {more.length > 0 ? (
          <li className="flex min-w-0 flex-1">
            <button
              type="button"
              className={cn(BAR_LINK, moreActive && 'text-[var(--resident-active)]')}
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
              data-testid="owner-bottom-more"
            >
              <Ellipsis aria-hidden="true" className="size-5" />
              <span>{t('ownerPortal.layout.bottomNav.more')}</span>
            </button>
          </li>
        ) : null}
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="px-4 pb-6" data-testid="owner-bottom-more-sheet">
          <SheetTitle className="px-1 pb-2 pt-1 text-base">{t('ownerPortal.layout.bottomNav.moreTitle')}</SheetTitle>
          <ul className="grid gap-1">
            {more.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <Link to={item.to} className="resident-link min-h-11" onClick={() => setOpen(false)} data-testid={`owner-more-${item.key}`}>
                    <Icon aria-hidden="true" />
                    {t(item.labelKey)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
