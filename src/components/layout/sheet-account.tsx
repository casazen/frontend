import { useId, useState } from 'react';
import { ChevronDown, Compass, LogOut, SlidersHorizontal, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/use-auth';
import { useWorkspace } from '@/hooks/use-workspace';
import { profilePathForContext } from '@/lib/profile-path';
import { cn, getInitials } from '@/lib/utils';
import { useAppShell } from './app-shell-context';
import { LanguageSwitcher } from './language-switcher';
import { WorkspaceViewDialog } from './workspace-view-dialog';

interface SheetAccountProps {
  onNavigate: () => void;
}

const ROW_CLASS =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring';

export function SheetAccount({ onNavigate }: SheetAccountProps) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { activeContext } = useWorkspace();
  const shell = useAppShell();
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const panelId = useId();

  if (!user) return null;

  const displayName = user.name || user.email || '';

  return (
    <section data-testid="sheet-account" className="mt-4 border-t pt-3">
      {activeContext === 'admin' ? (
        <Link to="/app/admin/help" onClick={onNavigate} className={ROW_CLASS}>
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('guide.button')}
        </Link>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="h-9 w-9">
          <AvatarImage src={user.picture} alt="" />
          <AvatarFallback>{getInitials(displayName || 'U')}</AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{displayName}</span>
          <span className="block truncate text-sm text-muted-foreground">{t('appShell.account.profileAndLanguage')}</span>
        </span>
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      <div id={panelId} hidden={!open} className="space-y-1 pt-1">
        <Link to={profilePathForContext(activeContext)} onClick={onNavigate} className={ROW_CLASS}>
          <User className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('shared.userMenu.profile')}
        </Link>
        <div className="flex min-h-11 items-center justify-between gap-3 px-3">
          <span className="text-sm font-medium">{t('language.label')}</span>
          <LanguageSwitcher />
        </div>
        {/* The other areas keep the profile menu in the bar of the phone, which has this entry. */}
        {activeContext === 'admin' && shell?.viewKey ? (
          <button type="button" onClick={() => setCustomizing(true)} className={ROW_CLASS}>
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('workspaceView.title')}
          </button>
        ) : null}
        <button type="button" onClick={logout} className={ROW_CLASS}>
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('shared.userMenu.logout')}
        </button>
      </div>
      {customizing && shell?.viewKey ? <WorkspaceViewDialog viewKey={shell.viewKey} contextKey={shell.contextKey} onClose={() => setCustomizing(false)} /> : null}
    </section>
  );
}
