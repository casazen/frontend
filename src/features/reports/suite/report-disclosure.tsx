import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/** What the page of before showed in full and the view keeps one click away: it is read from the server only when it is opened. */
export function ReportDisclosure({ title, testId, children }: { title: string; testId?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="group rounded-lg border border-(--stone-200) bg-card" onToggle={(event) => setOpen(event.currentTarget.open)} data-testid={testId}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-base font-semibold md:px-5 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      {open ? <div className="space-y-6 border-t border-(--stone-200) p-4 md:p-5">{children}</div> : null}
    </details>
  );
}
