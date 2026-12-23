import { useId, type ReactNode, type Ref } from 'react';
import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  testId?: string;
  titleRef?: Ref<HTMLHeadingElement>;
  'data-domain'?: string;
}

export function SettingsCard({ title, description, action, children, className, bodyClassName, id, testId, titleRef, ...data }: SettingsCardProps) {
  const titleId = useId();
  return (
    <section id={id} aria-labelledby={titleId} className={cn('min-w-0 rounded-lg border bg-card', className)} data-testid={testId} {...data}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-3.5 sm:px-5">
        <h2 id={titleId} ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="min-w-0 text-base font-semibold wrap-anywhere focus:outline-none">{title}</h2>
        {action}
      </div>
      <div className={cn('space-y-3.5 px-4 py-4 sm:px-5', bodyClassName)}>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {children}
      </div>
    </section>
  );
}
