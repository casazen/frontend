import type { ReactNode, Ref } from 'react';
import { ChevronDown } from 'lucide-react';

interface BillingDisclosureProps {
  id?: string;
  title: string;
  summary?: string;
  detailsRef?: Ref<HTMLDetailsElement>;
  testId?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function BillingDisclosure({ id, title, summary, detailsRef, testId, defaultOpen = false, children }: BillingDisclosureProps) {
  return (
    <details id={id} ref={detailsRef} open={defaultOpen} data-testid={testId} className="group min-w-0 scroll-mt-4 rounded-lg border bg-card">
      <summary className="grid min-h-13 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-4 py-3 sm:px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <h2 className="col-start-1 break-words text-base font-semibold">{title}</h2>
        {summary ? <span className="col-start-1 row-start-2 break-words text-xs text-muted-foreground">{summary}</span> : null}
        <ChevronDown
          aria-hidden="true"
          className="col-start-2 row-span-2 row-start-1 size-5 shrink-0 text-foreground/70 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="min-w-0 space-y-4 border-t px-4 py-4 sm:px-5">{children}</div>
    </details>
  );
}
