import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

interface CopyTextProps {
  text: string;
  label: string;
  disabled?: boolean;
  testId: string;
}

export function CopyText({ text, label, disabled, testId }: CopyTextProps) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('marketplace.change.function.copied'));
    } catch {
      toast.error(t('marketplace.change.function.copyFailed'));
    }
  };

  return (
    <div className="space-y-3">
      <p role="group" aria-label={label} className="whitespace-pre-wrap rounded-lg border bg-surface-2 px-3.5 py-3 font-mono text-[13px] leading-normal wrap-break-word" data-testid={`${testId}-text`}>
        {text}
      </p>
      <Button type="button" variant="outline" size="sm" className="max-md:min-h-11 max-md:w-full" onClick={() => void copy()} disabled={disabled} data-testid={`${testId}-copy`}>
        <Copy aria-hidden="true" className="size-4" />
        {t('marketplace.change.function.copy')}
      </Button>
    </div>
  );
}
