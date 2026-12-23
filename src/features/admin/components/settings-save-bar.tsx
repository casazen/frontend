import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Check, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui-store';

interface SettingsSaveBarProps {
  dirty: boolean;
  blocked: boolean;
  saving: boolean;
  saveLabel: string;
  onCancel: () => void;
  lastChange?: { at?: string | null; by?: string | null };
}

/** The last row of a settings page: a card on a computer, the buttons fixed above the bottom bar on a phone. */
export function SettingsActionBar({ children, className, testId }: { children: ReactNode; className?: string; testId?: string }) {
  const barIsThere = useUiStore(state => state.bottomBarVisible);
  const setMobilePrimaryVisible = useUiStore(state => state.setMobilePrimaryVisible);
  useEffect(() => {
    setMobilePrimaryVisible(true);
    return () => setMobilePrimaryVisible(false);
  }, [setMobilePrimaryVisible]);
  return (
    <div data-testid={testId}
      style={{ '--save-bottom': barIsThere ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)' } as CSSProperties}
      className={cn('flex items-center gap-2.5 bg-card max-md:fixed max-md:inset-x-0 max-md:bottom-(--save-bottom) max-md:z-40 max-md:border-t max-md:px-4 max-md:py-2', className)}>
      {children}
    </div>
  );
}

/** The end of a settings form: what is still to save, «Annulla» and «Salva». */
export function SettingsSaveBar({ dirty, blocked, saving, saveLabel, onCancel, lastChange }: SettingsSaveBarProps) {
  const { t, i18n } = useTranslation();
  const changedOn = lastChange?.at ? formatRomeDateTime(lastChange.at, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const Icon = dirty ? Pencil : Check;

  return (
    <SettingsActionBar testId="settings-save-bar" className="md:rounded-lg md:border md:px-4 md:py-3">
      <p role="status" className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5 text-xs text-muted-foreground max-md:sr-only">
        <span className={dirty
          ? 'inline-flex items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-2 py-0.5 font-semibold text-warning-foreground'
          : 'inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2 py-0.5 font-semibold text-success-foreground'}>
          <Icon className="size-3" aria-hidden="true" />{t(dirty ? 'admin.fiscalSettings.unsaved' : 'propertySheet.save.allSaved')}
        </span>
        {changedOn ? <span>{lastChange?.by ? t('admin.staff.changedBy', { name: lastChange.by, date: changedOn }) : t('admin.staff.changedOn', { date: changedOn })}</span> : null}
      </p>
      <Button type="button" variant="outline" className="min-h-11 max-md:min-h-12 max-md:flex-1" disabled={!dirty || blocked} onClick={onCancel}>{t('common.cancel')}</Button>
      <Button type="submit" className="min-h-11 max-md:min-h-12 max-md:flex-1" disabled={!dirty || blocked} loading={saving}>{saveLabel}</Button>
    </SettingsActionBar>
  );
}
