import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { useStaffAccess } from '../use-staff-access';

interface AdminKpiCardProps {
  title: string;
  value: string;
  description: string;
  /** The same line without the note on the currency, for the narrow tile of the phone. */
  shortDescription: string;
  shortValue?: string;
  icon: LucideIcon;
  to: string;
  highlight?: boolean;
}

export function AdminKpiCard({ title, value, description, shortDescription, shortValue = value, icon: Icon, to, highlight }: AdminKpiCardProps) {
  const allowed = useStaffAccess()(to);
  const phone = useMediaQuery(PHONE_QUERY);
  const content = phone ? (
    <>
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-text">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <strong className="block text-lg leading-tight tabular-nums">{shortValue}</strong>{' '}
        <span className="block text-xs text-muted-foreground">{title} · {shortDescription}</span>
      </span>
    </>
  ) : (
    <>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-4 shrink-0 text-primary-text" aria-hidden />
        <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
      </span>{' '}
      <strong className="text-[1.375rem] font-semibold leading-tight tabular-nums [overflow-wrap:anywhere]">{value}</strong>{' '}
      <span className="text-xs text-muted-foreground">{description}</span>
    </>
  );
  const className = cn(
    'flex min-w-0 border bg-card outline-none',
    phone ? 'min-h-15 items-center gap-2.5 rounded-xl px-3 py-2.5' : 'flex-col gap-0.5 rounded-lg px-4 py-3.5',
    highlight && !phone && 'border-[var(--ametista-300)] bg-primary-soft/60',
  );
  return allowed
    ? <Link data-testid="admin-kpi" to={to} className={cn(className, 'transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring')}>{content}</Link>
    : <div data-testid="admin-kpi" className={className}>{content}</div>;
}
