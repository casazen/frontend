import { useTranslation } from 'react-i18next';
import { Check, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SettingsLastChange } from '@/types/settings-audit.types';

interface SheetSaveBarProps {
  changes: string[];
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
  error?: string | null;
  lastChange?: SettingsLastChange | null;
  saveBlocked?: boolean;
  saveLabel?: string;
  saveTestId?: string;
}

function useLastChangeText(lastChange: SettingsLastChange | null | undefined) {
  const { t, i18n } = useTranslation();
  if (!lastChange?.updatedAt) return null;
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(new Date(lastChange.updatedAt));
  const name = lastChange.updatedBy?.displayName?.trim();
  return name ? t('propertySheet.save.lastChangeBy', { name, date }) : t('propertySheet.save.lastChange', { date });
}

export function SheetSaveBar({ changes, saving, onCancel, onSave, error, lastChange, saveBlocked = false, saveLabel, saveTestId = 'sheet-save' }: SheetSaveBarProps) {
  const { t } = useTranslation();
  const dirty = changes.length > 0;
  const lastChangeText = useLastChangeText(lastChange);
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex max-md:bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+0.5rem)] flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur" data-testid="sheet-save-bar">
      <div className="min-w-0 flex-1 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-x-3" role="status" aria-live="polite">
        {dirty ? (
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-2.5 py-0.5 font-semibold text-warning-foreground">
              <Pencil aria-hidden="true" className="size-3.5" />
              {t('propertySheet.save.unsaved')}
            </span>
            <span className="text-foreground/80">{changes.join(', ')}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 font-semibold text-success-foreground">
            <Check aria-hidden="true" className="size-3.5" />
            {t('propertySheet.save.allSaved')}
          </span>
        )}
        {lastChangeText && <span className="mt-1 block text-xs text-muted-foreground sm:mt-0" data-testid="sheet-last-change">{lastChangeText}</span>}
        {error && <span role="alert" className="mt-1 block w-full text-destructive">{error}</span>}
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button type="button" variant="outline" className="flex-1 sm:flex-none" disabled={!dirty || saving} onClick={onCancel}>{t('common.cancel')}</Button>
        <Button type="button" className="flex-1 sm:flex-none" disabled={!dirty || saving || saveBlocked} onClick={onSave} data-testid={saveTestId}>
          {saving ? t('propertySheet.save.saving') : saveLabel ?? t('propertySheet.save.save')}
        </Button>
      </div>
    </div>
  );
}
