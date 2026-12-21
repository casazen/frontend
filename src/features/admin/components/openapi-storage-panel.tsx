import { useTranslation } from 'react-i18next';
import type { PlatformConnection, PlatformSetup } from '@/api/platform-issuance.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { isStayDate } from '@/lib/stay-dates';
import { formatDate } from '@/lib/utils';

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
    <div className="space-y-3 text-sm leading-relaxed">
      <p>{t('admin.fiscalSettings.storage.token')}</p>
      <p className="text-muted-foreground">{t('admin.fiscalSettings.storage.deposit')}</p>
      {dirty || !canTest ? (
        <Alert variant={pausesSending ? 'warning' : 'info'}>{t(prerequisite)}</Alert>
      ) : !testing && (
        <Alert variant={ready ? 'success' : problem ? 'warning' : 'info'}>
          {problem
            ? t([`admin.fiscalSettings.results.${code}`, 'admin.fiscalSettings.results.storage_unavailable'])
            : t(status)}
          {paidUntil && isStayDate(paidUntil) && (
            <p className="mt-1 font-medium">{t('admin.fiscalSettings.storage.paidUntil', { date: formatDate(paidUntil) })}</p>
          )}
        </Alert>
      )}
      <div className="grid gap-2">
        <Button type="button" className="h-auto min-h-11 whitespace-normal" variant="outline"
          disabled={!canTest || testing} loading={testing} onClick={onTest}>
          {t('admin.fiscalSettings.storage.test')}
        </Button>
        {canActivate && (
          <Button type="button" className="h-auto min-h-11 whitespace-normal" onClick={onActivate}>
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
