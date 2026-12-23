import { useId, type ChangeEvent, type ReactNode } from 'react';

interface ChoiceRowProps {
  name: string;
  value?: string;
  title: ReactNode;
  description?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  testId?: string;
}

/** One answer of a single choice, as a full-width row with a border; the chosen one is outlined. */
export function ChoiceRow({ name, value, title, description, checked, disabled, onChange, testId }: ChoiceRowProps) {
  const id = useId();
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm has-checked:border-[var(--ink-700)] has-checked:bg-muted/40 has-checked:ring-1 has-checked:ring-[var(--ink-700)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:cursor-not-allowed has-disabled:opacity-60">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-0.5 size-4 shrink-0 accent-[var(--ink-700)]"
        aria-labelledby={`${id}-title`}
        aria-describedby={description ? `${id}-description` : undefined}
        data-testid={testId}
      />
      <span className="min-w-0">
        <span id={`${id}-title`} className="block break-words font-semibold">{title}</span>
        {description && <span id={`${id}-description`} className="block break-words text-xs text-muted-foreground">{description}</span>}
      </span>
    </label>
  );
}
