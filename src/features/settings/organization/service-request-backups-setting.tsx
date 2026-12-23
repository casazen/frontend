import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SettingsCard } from '@/components/shared/settings-card';
import { SettingSwitch } from '@/features/settings-center/components/setting-switch';
import { SheetSaveBar } from '@/features/settings-center/property-sheet/sheet-save-bar';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useOrgServiceRequestSettings, useUpdateOrgServiceRequestSettings } from './use-org-settings';

/**
 * The org's choice for its requests to suppliers (SP-BKP): whether a request also goes to up to three backup suppliers, declared as such,
 * with the chosen supplier keeping an hour to answer.
 * Only for the org billing administrator (the page that holds it already asks for one) and only while the server has the rule on; a
 * single request can still say otherwise (the choice in the guided request).
 */
export function ServiceRequestBackupsSetting() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const available = isFeatureEnabled(flags, 'supplierRequestBackups');
  const settings = useOrgServiceRequestSettings(available);
  const update = useUpdateOrgServiceRequestSettings();

  const [draft, setDraft] = useState<boolean | null>(null);

  if (!available || !settings.data) return null;

  const saved = settings.data.useBackupSuppliers;
  const value = draft ?? saved;

  return (
    <div className="space-y-4">
      <SettingsCard title={t('orgSettings.backups.title')} testId="org-backups-section">
        <SettingSwitch
          testId="org-backups-switch"
          title={t('orgSettings.backups.label')}
          hint={t('orgSettings.backups.help')}
          checked={value}
          disabled={update.isPending}
          onChange={setDraft}
        />
      </SettingsCard>
      <SheetSaveBar
        changes={value === saved ? [] : [t('orgSettings.backups.label')]}
        saving={update.isPending}
        onCancel={() => setDraft(null)}
        onSave={() => update.mutate({ useBackupSuppliers: value }, { onSuccess: () => setDraft(null) })}
      />
    </div>
  );
}
