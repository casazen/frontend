import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { cn } from '@/lib/utils';

export function PaymentPanel({ id, icon, title, action, flush = false, dashed = false, children }: {
  id?: string; icon: LucideIcon; title: string; action?: ReactNode; flush?: boolean; dashed?: boolean; children?: ReactNode;
}) {
  return (
    <InfoCard divided id={id} icon={icon} title={title} titleAs="h3" aside={action} tabIndex={id ? -1 : undefined}
      className={cn('scroll-mt-20 outline-none', dashed && 'border-dashed')} bodyClassName={flush ? 'gap-0 overflow-hidden p-0 sm:p-0' : undefined}>
      {children}
    </InfoCard>
  );
}

export const TH = 'px-3 py-2.5 text-xs font-semibold text-foreground/70';
export const TD = 'px-3 py-2.5 align-middle';
export const HEAD_ROW = 'border-b border-[var(--stone-200)] bg-[var(--stone-50)] text-left';
export const BODY_ROW = 'border-b border-[var(--stone-100)]';
export const FOOT_ROW = 'border-t border-[var(--stone-400)]';
export const DETAIL = 'block text-xs font-normal text-muted-foreground';
