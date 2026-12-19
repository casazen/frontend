import { useTranslation } from 'react-i18next';
import { Check, CircleDot } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SheetSaveBarProps {
  changes: string[];
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
  error?: string | null;
  lastChange?: string | null;
}

/** Always in sight at the foot of the sheet: what changed, Annulla and Salva. */
export function SheetSaveBar({ changes, saving, onCancel, onSave, error, lastChange }: SheetSaveBarProps) {
  const { t } = useTranslation();
  const dirty = changes.length > 0;
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur" data-testid="sheet-save-bar">
      <p className="min-w-0 flex-1 text-sm" role="status" aria-live="polite">
        {dirty ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-warning-foreground">
            <CircleDot aria-hidden="true" className="size-4" />
            {t('propertySheet.save.unsaved')}
            <span className="font-normal text-foreground/80">{changes.join(', ')}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Check aria-hidden="true" className="size-4" />{t('propertySheet.save.allSaved')}</span>
        )}
        {lastChange && <span className="block text-xs text-muted-foreground" data-testid="sheet-last-change">{lastChange}</span>}
        {error && <span role="alert" className="mt-1 block text-destructive">{error}</span>}
      </p>
      <Button type="button" variant="outline" disabled={!dirty || saving} onClick={onCancel}>{t('common.cancel')}</Button>
      <Button type="button" disabled={!dirty || saving} onClick={onSave} data-testid="sheet-save">
        {t(saving ? 'propertySheet.save.saving' : 'propertySheet.save.save')}
      </Button>
    </div>
  );
}
