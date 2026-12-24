import { useTranslation } from 'react-i18next';
import type { NavCountKey, RouteManifestEntry } from '@/config/route-manifest';
import { getNavCountLabel } from '@/lib/nav-labels';
import { cn } from '@/lib/utils';

interface NavCountPillProps {
  entry: RouteManifestEntry;
  count: number;
  className?: string;
}

const PILL_COLOR: Record<NavCountKey, string> = {
  bookingRequests: 'bg-primary text-primary-foreground',
  supplierRequests: 'bg-primary text-primary-foreground',
  supplierDisputes: 'bg-primary text-primary-foreground',
  compliance: 'bg-destructive text-destructive-foreground',
  activities: 'bg-destructive text-destructive-foreground',
  approvals: 'bg-primary text-primary-foreground',
  verifications: 'bg-primary text-primary-foreground',
  alloggiati: 'bg-destructive text-destructive-foreground',
  istat: 'bg-destructive text-destructive-foreground',
  cin: 'bg-destructive text-destructive-foreground',
  messages: 'bg-primary text-primary-foreground',
  paymentsToCollect: 'bg-primary text-primary-foreground',
  guestRequests: 'bg-destructive text-destructive-foreground',
  supplierSetup: 'bg-warning',
  settingsTodo: 'bg-warning',
  staffInvoices: 'bg-[var(--terra-600)] text-white',
  staffDisputes: 'bg-[var(--terra-600)] text-white',
  staffPayments: 'bg-[var(--terra-600)] text-white',
  staffAssist: 'bg-[var(--terra-600)] text-white',
  staffJobs: 'bg-[var(--terra-600)] text-white',
  staffWorkspaces: 'bg-[var(--terra-600)] text-white',
  longRentDeadlines: 'bg-destructive text-destructive-foreground',
  longRentRents: 'bg-destructive text-destructive-foreground',
  longRentLeases: 'bg-primary text-primary-foreground',
  longRentRequests: 'bg-primary text-primary-foreground',
};

const DOT_COUNTS: ReadonlySet<NavCountKey> = new Set(['supplierSetup', 'settingsTodo']);

export function NavCountPill({ entry, count, className }: NavCountPillProps) {
  const { t } = useTranslation();
  if (!entry.navCount || count <= 0) return null;
  // What is still to complete is one thing to look at, not a number of things: the mockup draws a dot.
  if (DOT_COUNTS.has(entry.navCount)) {
    return (
      <span data-testid="nav-count" data-count-kind={entry.navCount} className={cn('inline-flex size-2.5 shrink-0 rounded-full', PILL_COLOR[entry.navCount], className, 'h-2.5 min-w-0 px-0')}>
        <span className="sr-only">{`, ${getNavCountLabel(entry.navCount, count, t)}`}</span>
      </span>
    );
  }
  return (
    <span
      data-testid="nav-count"
      data-count-kind={entry.navCount}
      className={cn('inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold leading-none tabular-nums', PILL_COLOR[entry.navCount], className)}
    >
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{`, ${getNavCountLabel(entry.navCount, count, t)}`}</span>
    </span>
  );
}
