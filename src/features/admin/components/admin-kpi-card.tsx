import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStaffAccess } from '../use-staff-access';
import { cn } from '@/lib/utils';

interface AdminKpiCardProps {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  to: string;
  highlight?: boolean;
}

export function AdminKpiCard({ title, value, description, icon: Icon, to, highlight }: AdminKpiCardProps) {
  const allowed = useStaffAccess()(to);
  const content = (
    <>

      <div className="flex items-start gap-2 text-sm font-medium">
        <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</span>
        {allowed && <ArrowUpRight className="hidden size-4 text-muted-foreground group-hover:text-primary sm:block" aria-hidden />}
      </div>
      <strong className={cn('my-1 text-xl tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl', highlight && 'text-primary-text')}>
        {value}
      </strong>{' '}
      <span className="text-xs leading-5 text-foreground/75 sm:text-sm">{description}</span>
    </>
  );
  const className = 'group row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0 p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring';
  return allowed
    ? <Link data-testid="admin-kpi" to={to} className={cn(className, 'hover:bg-muted')}>{content}</Link>
    : <div data-testid="admin-kpi" className={className}>{content}</div>;
}
