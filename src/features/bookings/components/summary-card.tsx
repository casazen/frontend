import { useId, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function SummaryCard({ icon: Icon, title, value, children, testId }: { icon?: LucideIcon; title: string; value: ReactNode; children?: ReactNode; testId?: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-testid={testId} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card px-4 py-4 text-sm sm:px-5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-start">
        <h2 id={titleId} className="flex items-center gap-2 text-base font-semibold sm:text-xs sm:uppercase sm:tracking-wide sm:text-foreground/65">
          {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}{title}
        </h2>
        <div className="text-[0.8125rem] font-semibold leading-tight sm:text-xl">{value}</div>
      </div>
      {children}
    </section>
  );
}
