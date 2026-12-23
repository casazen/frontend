import { useId, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function SummaryCard({ icon: Icon, title, children, testId }: { icon: LucideIcon; title: string; children: ReactNode; testId?: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-testid={testId} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card px-4 py-4 text-sm sm:px-5">
      <h2 id={titleId} className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground/65">
        <Icon aria-hidden="true" className="size-4 shrink-0" />{title}
      </h2>
      {children}
    </section>
  );
}
