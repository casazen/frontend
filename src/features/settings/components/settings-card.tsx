import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

export { SettingsCard } from '@/components/shared/settings-card';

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
