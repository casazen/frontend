import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ellipsis, FileText, FolderOpen, House, Landmark, LogOut, Wrench } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { tenantContractPath, tenantDocumentsPath, tenantDuesPath, tenantMaintenancePath, TENANT_AREA_PATH } from './paths';

const BAR_LINK = 'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[0.75rem] font-semibold leading-tight text-muted-foreground';

/**
 * The bar at the bottom of the phone inside one lease (board 143·390): Contratto, Pagamenti, Documenti, Manutenzione and «Altro», which holds
 * the list of the contracts and the way out. On a wider screen the rail above has the same places.
 */
export function TenantBottomBar({ leaseId, onSignOut }: { leaseId: string; onSignOut: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const items = [
    { key: 'contract', to: tenantContractPath(leaseId), end: true, icon: FileText, label: t('tenantArea.nav.contract') },
    { key: 'dues', to: tenantDuesPath(leaseId), end: false, icon: Landmark, label: t('tenantArea.nav.dues') },
    { key: 'documents', to: tenantDocumentsPath(leaseId), end: false, icon: FolderOpen, label: t('tenantArea.nav.documents') },
    { key: 'maintenance', to: tenantMaintenancePath(leaseId), end: false, icon: Wrench, label: t('tenantArea.nav.maintenance') },
  ];
  const moreActive = pathname === TENANT_AREA_PATH;

  return (
    <nav aria-label={t('tenantArea.nav.label')} className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--resident-line)] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" data-testid="tenant-bottom-nav">
      <ul className="flex">
        {items.map((item) => (
          <li key={item.key} className="flex min-w-0 flex-1">
            <NavLink to={item.to} end={item.end} className={({ isActive }) => cn(BAR_LINK, isActive && 'text-[var(--resident-active)]')} data-testid={`tenant-bottom-${item.key}`}>
              <item.icon aria-hidden="true" className="size-5" />
              <span className="max-w-full truncate">{item.label}</span>
            </NavLink>
          </li>
        ))}
        <li className="flex min-w-0 flex-1">
          <button
            type="button"
            className={cn(BAR_LINK, moreActive && 'text-[var(--resident-active)]')}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            data-testid="tenant-bottom-more"
          >
            <Ellipsis aria-hidden="true" className="size-5" />
            <span>{t('tenantArea.nav.more')}</span>
          </button>
        </li>
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="px-4 pb-6" data-testid="tenant-bottom-more-sheet">
          <SheetTitle className="px-1 pb-2 pt-1 text-base">{t('tenantArea.nav.moreTitle')}</SheetTitle>
          <ul className="grid gap-1">
            <li>
              <Link to={TENANT_AREA_PATH} className="resident-link min-h-11" onClick={() => setOpen(false)} data-testid="tenant-more-contracts">
                <House aria-hidden="true" />
                {t('tenantArea.nav.contracts')}
              </Link>
            </li>
            <li>
              <button
                type="button"
                className="resident-link min-h-11 w-full"
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
                data-testid="tenant-more-sign-out"
              >
                <LogOut aria-hidden="true" />
                {t('tenantArea.signOut')}
              </button>
            </li>
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
