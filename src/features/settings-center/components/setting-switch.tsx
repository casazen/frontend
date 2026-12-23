import { useId } from 'react';
import { Switch } from '@/components/ui/switch';

interface SettingSwitchProps {
  title: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  testId?: string;
}

export function SettingSwitch({ title, hint, checked, disabled, onChange, testId }: SettingSwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        {hint && <span id={`${id}-hint`} className="block text-sm text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} aria-describedby={hint ? `${id}-hint` : undefined} checked={checked} disabled={disabled} onCheckedChange={onChange} data-testid={testId} />
    </div>
  );
}
