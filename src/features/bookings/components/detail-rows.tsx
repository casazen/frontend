import type { ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';

export function DetailRows({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('min-w-0 space-y-2 text-sm', className)}>{children}</dl>;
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
      className="grid min-w-0 scroll-mt-20 grid-cols-[minmax(5.5rem,7.5rem)_minmax(0,1fr)] gap-x-4 rounded-sm outline-none focus:outline-2 focus:outline-offset-4 focus:outline-ring">
      <dt className="text-muted-foreground">{label}</dt>{' '}
      <dd className={cn('min-w-0 break-words font-medium', mono && 'break-all font-mono text-[0.8125rem]')}>{children}</dd>
    </div>
  );
}
