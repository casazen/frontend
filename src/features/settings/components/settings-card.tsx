import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: ReactNode;
  action?: ReactNode;
  description?: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  testId?: string;
  titleRef?: Ref<HTMLHeadingElement>;
  'data-domain'?: string;
  children: ReactNode;
}

export function SettingsCard({ title, action, description, className, bodyClassName, id, testId, titleRef, children, ...data }: SettingsCardProps) {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn('min-w-0 overflow-hidden rounded-lg border bg-card text-card-foreground', className)}
      data-testid={testId}
      {...data}
    >
      <header className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1 basis-40">
          <h2 id={titleId} ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-base font-semibold wrap-anywhere focus:outline-none">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </header>
      <div className={cn('min-w-0 space-y-4 px-4 py-4 sm:px-5', bodyClassName)}>{children}</div>
    </section>
  );
}

interface RadioOptionProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'title' | 'className'> {
  title: ReactNode;
  description?: ReactNode;
}

export const RadioOption = forwardRef<HTMLInputElement, RadioOptionProps>(function RadioOption({ title, description, ...input }, ref) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-[color:var(--stone-300,var(--color-border))] bg-card px-3.5 py-3 text-sm has-checked:border-foreground has-checked:bg-muted/40 has-checked:ring-1 has-checked:ring-inset has-checked:ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:cursor-not-allowed has-disabled:opacity-60">
      <input ref={ref} type="radio" className="mt-0.5 size-4 shrink-0 accent-[color:var(--ink-700,currentColor)] outline-none" {...input} />
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {description ? <span className="block text-muted-foreground wrap-anywhere">{description}</span> : null}
      </span>
    </label>
  );
});
