import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

/** An identifier to paste elsewhere (Stripe, a report): it is all there, and a press copies it. */
export function CopyId({ id, label }: { id: string; label: string }) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      toast.success(t('admin.copyId.done'));
    } catch {
      toast.error(t('admin.copyId.error'));
    }
  };
  return (
    <button type="button" onClick={() => void copy()} aria-label={t('admin.copyId.label', { what: label, id })}
      className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-sm text-left font-mono text-xs text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="min-w-0 break-all">{id}</span>
      <Copy className="size-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}
