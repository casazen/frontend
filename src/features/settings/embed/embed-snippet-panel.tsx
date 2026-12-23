import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SettingsCard } from '../components/settings-card';
import { buildEmbedMountOptions, buildEmbedSnippet, type EmbedSnippetInput } from './embed-snippet';
import { EmbedPreview } from './embed-preview';

export type SnippetPlan = { state: 'ready'; input: EmbedSnippetInput } | { state: 'waiting'; message: string };

const COPIED_MS = 2000;

export function EmbedSnippetPanel({ plan, children }: { plan: SnippetPlan; children?: ReactNode }) {
  const { t } = useTranslation();
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const snippet = plan.state === 'ready' ? buildEmbedSnippet(plan.input) : null;
  const copied = snippet !== null && copiedText === snippet;

  useEffect(() => {
    if (copiedText === null) return;
    const timer = setTimeout(() => setCopiedText(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedText]);

  const copy = async () => {
    if (snippet === null) return;
    try {
      await navigator.clipboard.writeText(snippet);
    } catch {
      toast.error(t('embed.settings.snippet.copyFailed'));
      return;
    }
    setCopiedText(snippet);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2" data-testid="embed-snippet-panel" data-state={plan.state}>
      <SettingsCard title={t('embed.settings.snippet.title')}>
        {snippet !== null ? (
          <pre
            tabIndex={0}
            aria-label={t('embed.settings.snippet.title')}
            className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg border bg-muted/50 px-3.5 py-3 text-[13px] leading-relaxed"
            data-testid="embed-snippet"
          >
            <code>{snippet}</code>
          </pre>
        ) : (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground" role="status" data-testid="embed-snippet-waiting">
            {plan.state === 'waiting' ? plan.message : null}
          </p>
        )}
        <Button type="button" variant="outline" size="sm" disabled={snippet === null} onClick={() => void copy()} data-testid="embed-snippet-copy">
          {copied ? <Check aria-hidden="true" className="mr-2 h-4 w-4" /> : <Copy aria-hidden="true" className="mr-2 h-4 w-4" />}
          {copied ? t('embed.settings.snippet.copied') : t('embed.settings.snippet.copy')}
        </Button>
        {children}
        <p className="text-sm text-muted-foreground">{t('embed.settings.snippet.hint')}</p>
      </SettingsCard>

      <SettingsCard title={t('embed.settings.preview.title')}>
        {plan.state === 'ready' ? (
          <>
            <EmbedPreview base={plan.input.base} options={buildEmbedMountOptions(plan.input)} />
            <p className="text-sm text-muted-foreground">{plan.input.widget === 'search' ? t('embed.settings.preview.hintSearch') : t('embed.settings.preview.hint')}</p>
          </>
        ) : (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{t('embed.settings.preview.waiting')}</p>
        )}
      </SettingsCard>
    </div>
  );
}
