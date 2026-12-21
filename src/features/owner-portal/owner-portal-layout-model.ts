import { useEffect, type ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BedDouble, CalendarDays, FileStack, FolderOpen, LayoutDashboard, Mail, ReceiptText, UsersRound } from 'lucide-react';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useOwnerStatements } from '@/queries/ownerPortal';
import { currentData } from './owner-portal-model';
import { ownerPortalPaths } from './paths';

export function useOwnerPortalLayout(): boolean {
  const { flags } = useFeatureFlags();
  return isFeatureEnabled(flags, 'ownerPortalLayout');
}

export function useOwnerBookingsOpen(): boolean {
  const { flags } = useFeatureFlags();
  return isFeatureEnabled(flags, 'ownerBookingNet') && isFeatureEnabled(flags, 'agencyTier');
}

export type OwnerNavKey = 'home' | 'calendar' | 'bookings' | 'accounting' | 'documents' | 'issuedDocuments' | 'messages' | 'contacts';

export interface OwnerNavItem {
  key: OwnerNavKey;
  to: string;
  end?: boolean;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  labelKey: string;
  shortLabelKey?: string;
}

export function ownerNavItems(options: { bookingsOpen: boolean; issuedDocumentsOpen: boolean; canManageContacts: boolean }): OwnerNavItem[] {
  const items: Array<OwnerNavItem | null> = [
    { key: 'home', to: ownerPortalPaths.home, end: true, icon: LayoutDashboard, labelKey: 'ownerPortal.shell.nav.home' },
    { key: 'calendar', to: ownerPortalPaths.calendar(), icon: CalendarDays, labelKey: 'ownerPortal.shell.nav.calendar' },
    options.bookingsOpen ? { key: 'bookings', to: ownerPortalPaths.bookings, icon: BedDouble, labelKey: 'ownerPortal.shell.nav.bookings' } : null,
    {
      key: 'accounting',
      to: ownerPortalPaths.accounting,
      icon: ReceiptText,
      labelKey: options.bookingsOpen ? 'ownerPortal.shell.nav.statements' : 'ownerPortal.shell.nav.accounting',
      shortLabelKey: options.bookingsOpen ? 'ownerPortal.layout.bottomNav.statements' : 'ownerPortal.shell.nav.accounting',
    },
    { key: 'documents', to: ownerPortalPaths.documents, icon: FolderOpen, labelKey: 'ownerPortal.shell.nav.documents' },
    options.issuedDocumentsOpen ? { key: 'issuedDocuments', to: ownerPortalPaths.issuedDocuments, icon: FileStack, labelKey: 'ownerPortal.shell.nav.issuedDocuments' } : null,
    { key: 'messages', to: ownerPortalPaths.messages, icon: Mail, labelKey: 'ownerPortal.shell.nav.messages' },
    options.canManageContacts ? { key: 'contacts', to: ownerPortalPaths.contacts, icon: UsersRound, labelKey: 'ownerPortal.shell.nav.contacts' } : null,
  ];
  return items.filter((item): item is OwnerNavItem => item !== null);
}

const BOOKINGS_SEEN_KEY = 'casazen.owner-bookings-seen';

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(BOOKINGS_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

/** «Nuovo» stays on the Prenotazioni entry until the person has opened the page once on this browser: only a yes is kept, nothing of the owner. */
export function useBookingsNewBadge(enabled: boolean): boolean {
  const { pathname } = useLocation();
  const onBookings = pathname.startsWith(ownerPortalPaths.bookings);
  const seen = readSeen();
  useEffect(() => {
    if (!enabled || !onBookings || seen) return;
    try {
      window.localStorage.setItem(BOOKINGS_SEEN_KEY, '1');
    } catch {
      // A browser that keeps nothing shows the badge again next time: nothing else depends on it.
    }
  }, [enabled, onBookings, seen]);
  return enabled && !seen && !onBookings;
}

/**
 * The agency that manages the owner's properties, read from the statements it published (the portal has no other answer that names it). One agency is named; several are all
 * named; none (no statement yet, or no permission to read them) draws nothing.
 */
export function useOwnerAgencyLine(enabled: boolean): string | null {
  const { t } = useTranslation();
  const statements = currentData(useOwnerStatements(enabled));
  const names = [...new Set((statements ?? []).map((statement) => statement.agencyName.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  if (names.length === 0) return null;
  return names.length === 1 ? t('ownerPortal.layout.agencyLine', { agency: names[0] }) : t('ownerPortal.layout.agencyLineMany', { agencies: names.join(', ') });
}

export function displayNameOf(user: { name?: string; email?: string } | undefined): string {
  return user?.name?.trim() || user?.email?.trim() || '';
}

export const BOTTOM_KEYS: readonly OwnerNavKey[] = ['home', 'bookings', 'accounting', 'messages'];

export function useOwnerMonthlyStatementOpen(): boolean {
  const { flags } = useFeatureFlags();
  return isFeatureEnabled(flags, 'ownerMonthlyStatement') && isFeatureEnabled(flags, 'agencyTier');
}
