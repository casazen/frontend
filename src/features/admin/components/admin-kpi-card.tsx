import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  return (
    <Link
      to={to}
      data-testid="admin-kpi"
      className={cn(
        'group row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0 rounded-xl border p-3 shadow-sm outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring sm:p-5',
        highlight ? 'border-primary/20 bg-primary-soft' : 'bg-card',
      )}
    >
      <div className="flex items-start gap-2 text-sm font-medium">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</span>
        <ArrowUpRight className="hidden size-4 text-muted-foreground group-hover:text-primary sm:block" aria-hidden />
      </div>
      <strong className={cn('my-2 text-xl tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl', highlight && 'text-primary-text')}>
        {value}
      </strong>{' '}
      <span className="text-xs leading-5 text-foreground/75 sm:text-sm">{description}</span>
    </Link>
  );
}
