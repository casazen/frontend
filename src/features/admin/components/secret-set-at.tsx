import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';

/** A saved secret is never shown: only the day it was set, when the API returns it, and «Sostituisci» to type a new one. */
export function SecretSetAt({ label, setAt, onReplace, testId, onRemove }: { label: 'token' | 'key'; setAt?: string | null; onReplace: () => void; testId: string; onRemove?: () => void }) {
  const { t, i18n } = useTranslation();
  const text = setAt
    ? t(label === 'token' ? 'admin.secrets.tokenSetOn' : 'admin.secrets.keySetOn', { date: formatRomeDateTime(setAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' }) })
    : t(label === 'token' ? 'admin.secrets.tokenSet' : 'admin.secrets.keySet');
  return (
    <p className="flex min-h-11 flex-wrap items-center gap-2 rounded-md border border-input bg-card px-3 py-1 text-sm text-muted-foreground" data-testid={testId}>
      <span>{text} ·</span>
      <Button type="button" variant="outline" size="sm" className="text-foreground pointer-coarse:min-h-11" onClick={onReplace} data-testid={`${testId}-replace`}>
        {t('admin.secrets.replace')}
      </Button>
      {onRemove && (
        <Button type="button" variant="danger-outline" size="sm" className="pointer-coarse:min-h-11" onClick={onRemove} data-testid={`${testId}-remove`}>
          {t('admin.secrets.remove')}
        </Button>
      )}
    </p>
  );
}
