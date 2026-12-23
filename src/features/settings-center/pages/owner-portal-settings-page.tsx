import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { useOwnerPortalSettings, useSaveOwnerPortalSettings } from '@/queries/use-owner-portal-settings';
import type { OwnerPortalSettings } from '@/types/owner-portal-settings.types';
import { SettingSwitch } from '../components/setting-switch';
import { useSettingsDraft } from '../components/settings-draft';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

const VISIBLE = ['showBookings', 'showStatements', 'showDocuments', 'allowMessages'] as const;
const LANGUAGES = ['it', 'en'] as const;
const OWNERS_PATH = '/app/short-rent/owners';

export function OwnerPortalSettingsPage() {
  const { t } = useTranslation();
  const settings = useOwnerPortalSettings();
  if (settings.isLoading) return <Skeleton className="h-64 w-full" />;
  if (settings.isError || !settings.data) {
    return <ErrorState title={t('settingsCenter.ownerPortal.loadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  return <OwnerPortalForm key={settings.data.updatedAt ?? 'new'} settings={settings.data} />;
}

function OwnerPortalForm({ settings }: { settings: OwnerPortalSettings }) {
  const { t } = useTranslation();
  const update = useSaveOwnerPortalSettings();
  const { draft, set, changes, reset } = useSettingsDraft(
    {
      showBookings: settings.showBookings,
      showStatements: settings.showStatements,
      showDocuments: settings.showDocuments,
      allowMessages: settings.allowMessages,
      defaultLanguage: settings.defaultLanguage,
    },
    {
      showBookings: t('settingsCenter.ownerPortal.items.showBookings.title'),
      showStatements: t('settingsCenter.ownerPortal.items.showStatements.title'),
      showDocuments: t('settingsCenter.ownerPortal.items.showDocuments.title'),
      allowMessages: t('settingsCenter.ownerPortal.items.allowMessages.title'),
      defaultLanguage: t('settingsCenter.ownerPortal.language'),
    },
  );
  const save = () => update.mutate(draft);

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-4" data-testid="settings-owner-portal">
      <SettingsCard title={t('settingsCenter.ownerPortal.visibleTitle')}>
        <ul className="divide-y">
          {VISIBLE.map((key) => (
            <li key={key} className="py-3 first:pt-0">
              <SettingSwitch
                title={t(`settingsCenter.ownerPortal.items.${key}.title`)}
                hint={t(`settingsCenter.ownerPortal.items.${key}.hint`)}
                checked={draft[key]}
                onChange={(checked) => set({ [key]: checked })}
                testId={`owner-portal-${key}`}
              />
            </li>
          ))}
        </ul>
        <Alert variant="warning">{t('settingsCenter.ownerPortal.offNotice')}</Alert>
      </SettingsCard>
      <SettingsCard title={t('settingsCenter.ownerPortal.accessTitle')}>
        <Field label={t('settingsCenter.ownerPortal.language')} hint={t('settingsCenter.ownerPortal.languageHint')} className="max-w-xs">
          <Select value={draft.defaultLanguage} onChange={(event) => set({ defaultLanguage: event.target.value })} data-testid="owner-portal-language">
            {LANGUAGES.map((language) => <option key={language} value={language}>{t(`settingsCenter.ownerPortal.languages.${language}`)}</option>)}
          </Select>
        </Field>
        <Link to={OWNERS_PATH} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-4">
          {t('settingsCenter.ownerPortal.invite')}
        </Link>
      </SettingsCard>
      <SheetSaveBar
        changes={changes}
        saving={update.isPending}
        onCancel={reset}
        onSave={save}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('orgSettings.saveFailed') : null}
        lastChange={settings}
      />
    </form>
  );
}
