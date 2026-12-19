import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';

/** A saved secret is never shown: only the day it was set, and «Sostituisci» to type a new one. */
export function SecretSetAt({ label, setAt, onReplace, testId }: { label: 'token' | 'key'; setAt: string; onReplace: () => void; testId: string }) {
  const { t, i18n } = useTranslation();
  const date = formatRomeDateTime(setAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' });
  return (
    <p className="flex flex-wrap items-center gap-x-1 text-sm" data-testid={testId}>
      <span>{t(label === 'token' ? 'admin.secrets.tokenSetOn' : 'admin.secrets.keySetOn', { date })} ·</span>
      <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-1" onClick={onReplace} data-testid={`${testId}-replace`}>
        {t('admin.secrets.replace')}
      </Button>
    </p>
  );
}
