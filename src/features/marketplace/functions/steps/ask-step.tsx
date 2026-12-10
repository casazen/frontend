import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { LicensedContext } from '../licensed-request-model';

interface AskStepProps {
  context: LicensedContext;
}

export function AskStep({ context }: AskStepProps) {
  const { t } = useTranslation();
  const name = context.entry?.name ?? t('marketplace.licensed.thisFunction');
  const text = t('marketplace.licensed.ask.text', { name });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('marketplace.licensed.ask.copied'));
    } catch {
      toast.error(t('marketplace.licensed.ask.copyFailed'));
    }
  };

  return (
    <div className="flex flex-col gap-4" data-testid="licensed-ask-step">
      <p className="text-sm">{t('marketplace.licensed.ask.explain')}</p>
      <div className="space-y-2">
        <Textarea readOnly rows={4} value={text} aria-label={t('marketplace.licensed.ask.textLabel')} data-testid="licensed-guidance" />
        <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => void copy()} iconRight={<Copy />} data-testid="licensed-copy">
          {t('marketplace.licensed.ask.copy')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t('marketplace.licensed.ask.after')}</p>
    </div>
  );
}
