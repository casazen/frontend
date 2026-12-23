import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  testId?: string;
}

export function SettingsCard({ title, description, action, children, className, bodyClassName, testId }: SettingsCardProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn('min-w-0 rounded-lg border bg-card', className)} data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-3.5 sm:px-5">
        <h2 id={id} className="min-w-0 text-base font-semibold">{title}</h2>
        {action}
      </div>
      <div className={cn('space-y-3.5 px-4 py-4 sm:px-5', bodyClassName)}>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {children}
      </div>
    </section>
  );
}
