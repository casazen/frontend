import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface RadioCard<T extends string> {
  value: T;
  title: ReactNode;
  detail?: ReactNode;
}

interface RadioCardsProps<T extends string> {
  legend: string;
  options: readonly RadioCard<T>[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Short answers with nothing to explain: a list of buttons, without the circle. */
  plain?: boolean;
  /** Two short answers one beside the other, where there is room. */
  paired?: boolean;
  className?: string;
}

export function RadioCards<T extends string>({ legend, options, value, onChange, disabled = false, plain = false, paired = false, className }: RadioCardsProps<T>) {
  const name = useId();
  return (
    <fieldset role="radiogroup" className={cn(paired ? 'grid gap-3 sm:grid-cols-2' : 'space-y-2', className)}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => {
        const chosen = value === option.value;
        return (
          <label
            key={option.value}
            className={cn(
              'relative flex cursor-pointer items-start gap-3 rounded-lg border has-focus-visible:ring-2 has-focus-visible:ring-ring',
              plain ? 'min-h-11 items-center rounded-md px-3.5 py-2.5' : 'min-h-14 p-3',
              chosen ? (plain ? 'border-(--ametista-700) bg-(--ametista-50)' : 'border-(--ink-700) bg-(--stone-50)') : plain ? 'border-(--stone-300) bg-card hover:border-(--ametista-700)' : 'bg-card',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={chosen}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className={plain ? 'sr-only' : 'mt-0.5 size-[18px] shrink-0 accent-(--ink-700)'}
            />
            <span className="min-w-0">
              <span className={cn('block font-semibold wrap-anywhere', plain ? 'text-sm' : 'text-[15px]')}>{option.title}</span>
              {option.detail ? <span className="block text-sm text-(--stone-700) wrap-anywhere">{option.detail}</span> : null}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
