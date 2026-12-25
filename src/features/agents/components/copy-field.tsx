import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function CopyButton({ value, label, variant, className }: { value: string; label: string; variant?: ButtonProps['variant']; className?: string }) {
  const { t } = useTranslation();
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => toast.success(t('agents.webhookIn.copied')), () => toast.error(t('agents.webhookIn.notCopied')));
  };
  return <Button type="button" variant={variant} className={cn('min-h-11', className)} onClick={copy}>{label}</Button>;
}

export function ReadOnlyField({ label, value, hint, testId }: { label: string; value: string; hint?: string; testId?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <Input id={id} readOnly className="mt-1.5 h-11" value={value} aria-describedby={hint ? `${id}-hint` : undefined} onFocus={(event) => event.currentTarget.select()} data-testid={testId} />
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-(--stone-700)">{hint}</p> : null}
    </div>
  );
}

/** A key or a secret the server says once: it is here until the panel closes, and nowhere else. */
export function SecretOnce({ label, value, hint, copyLabel, testId }: { label: string; value: string; hint: string; copyLabel: string; testId: string }) {
  return (
    <div className="space-y-2" role="status">
      <ReadOnlyField label={label} value={value} hint={hint} testId={testId} />
      <CopyButton variant="outline" value={value} label={copyLabel} />
    </div>
  );
}
