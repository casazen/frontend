import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlatformConnection, PlatformSetup } from '@/api/platform-issuance.api';
import { Button } from '@/components/ui/button';
import { isStayDate } from '@/lib/stay-dates';
import { formatDate } from '@/lib/utils';
import { SettingsNotice } from './settings-notice';

const stepButton = 'h-auto min-h-9 whitespace-normal max-md:min-h-12 pointer-coarse:min-h-11';
const activatable = ['storage_issuer_missing', 'storage_disabled', 'storage_credit'];

interface Props {
  setup: PlatformSetup;
  result: (PlatformConnection & { tested: boolean }) | null;
  dirty: boolean;
  canTest: boolean;
  testing: boolean;
  onTest: () => void;
  onActivate: () => void;
}

export function OpenapiStoragePanel({ setup, result, dirty, canTest, testing, onTest, onActivate }: Props) {
  const { t } = useTranslation();
  const code = result?.ok === false ? result.code : setup.storageCheck;
  const ready = setup.preservationReady && setup.settings.preservation === 'openapi' && result?.ok !== false;
  const canActivate = canTest && !ready && result?.tested && !result.ok &&
    setup.storageCheck === result.code && activatable.includes(result.code);
  const problem = !ready && code && code !== 'ok';
  const paidUntil = setup.storagePaidUntil;
  const pausesSending = !setup.sandbox && setup.settings.enabled && setup.settings.preservation !== 'openapi';
  const prerequisite = pausesSending ? 'admin.fiscalSettings.storage.pause'
    : dirty ? 'admin.fiscalSettings.storage.saveFirst'
    : setup.problems.includes('channel_disabled') ? 'admin.fiscalSettings.results.channel_disabled'
    : 'admin.fiscalSettings.storage.channelFirst';
  const status = !ready ? 'admin.fiscalSettings.storage.pending'
    : setup.sandbox ? 'admin.fiscalSettings.storage.testReady'
    : 'admin.fiscalSettings.storage.ready';

  return (
    <div className="space-y-3 text-[13px] leading-relaxed">
      <p>{t('admin.fiscalSettings.storage.token')}</p>
      <p className="text-muted-foreground">{t('admin.fiscalSettings.storage.deposit')}</p>
      {dirty || !canTest ? (
        <SettingsNotice tone={pausesSending ? 'warning' : 'info'}>{t(prerequisite)}</SettingsNotice>
      ) : !testing && (
        <SettingsNotice tone={ready ? 'success' : problem ? 'warning' : 'info'}>
          {problem
            ? t([`admin.fiscalSettings.results.${code}`, 'admin.fiscalSettings.results.storage_unavailable'])
            : t(status)}
          {paidUntil && isStayDate(paidUntil) && (
            <p className="font-medium">{t('admin.fiscalSettings.storage.paidUntil', { date: formatDate(paidUntil) })}</p>
          )}
        </SettingsNotice>
      )}
      <div className="flex flex-wrap gap-2 max-md:flex-col">
        <Button type="button" size="sm" className={stepButton} variant="outline"
          disabled={!canTest || testing} loading={testing} onClick={onTest}>
          <RefreshCw className="size-4" aria-hidden="true" />{t('admin.fiscalSettings.storage.test')}
        </Button>
        {canActivate && (
          <Button type="button" size="sm" className={stepButton} variant="outline" aria-haspopup="dialog" onClick={onActivate}>
            {t('admin.fiscalSettings.storage.activate')}
          </Button>
        )}
      </div>
      {setup.settings.preservation === 'openapi' && !setup.sandbox && (
        <p className="text-muted-foreground">{t('admin.fiscalSettings.storage.renewal')}</p>
      )}
    </div>
  );
}
