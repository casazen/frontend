import type { ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';

/** On a phone the label is above its value; with `spread` both stay on one line, the value at the end. */
export function DetailRows({ children, className, spread = false }: { children: ReactNode; className?: string; spread?: boolean }) {
  return <dl className={cn('group/rows min-w-0 space-y-2 text-sm', className)} data-spread={spread || undefined}>{children}</dl>;
}

interface DetailRowProps {
  label: string;
  children: ReactNode;
  mono?: boolean;
  testId?: string;
  'data-guide'?: string;
  focusRef?: Ref<HTMLDivElement>;
}

export function DetailRow({ label, children, mono, testId, 'data-guide': guide, focusRef }: DetailRowProps) {
  return (
    <div ref={focusRef} tabIndex={focusRef ? -1 : undefined} data-testid={testId} data-guide={guide}
      className="grid min-w-0 scroll-mt-20 grid-cols-[minmax(5.5rem,7.5rem)_minmax(0,1fr)] gap-x-4 rounded-sm outline-none max-md:not-group-data-spread/rows:grid-cols-1 max-md:not-group-data-spread/rows:gap-y-0.5 focus:outline-2 focus:outline-offset-4 focus:outline-ring">
      <dt className="text-muted-foreground max-md:not-group-data-spread/rows:font-semibold max-md:not-group-data-spread/rows:text-foreground">{label}</dt>{' '}
      <dd className={cn('min-w-0 break-words font-medium max-md:not-group-data-spread/rows:font-normal max-md:group-data-spread/rows:text-end', mono && 'break-all font-mono text-[0.8125rem]')}>{children}</dd>
    </div>
  );
}
