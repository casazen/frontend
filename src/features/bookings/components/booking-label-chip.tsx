import { cn } from '@/lib/utils';
import type { BookingLabel } from '@/types/booking-label.types';

export function BookingLabelChip({ label, className }: { label: Pick<BookingLabel, 'name' | 'color'>; className?: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-semibold', className)}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
      <span className="min-w-0 truncate">{label.name}</span>
    </span>
  );
}
