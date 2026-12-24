import { useTranslation } from 'react-i18next';
import { leaveForConsent } from '@/features/integrations/octorate/use-octorate-connect';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useOctorateConnection, useStartOctorateConnect } from '@/queries/use-octorate-connection';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';

export default function ReconnectChannelsPanel() {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const connection = useOctorateConnection({ enabled: true });
  const start = useStartOctorateConnect();
  const data = connection.data;
  const byStaff = Boolean(data?.awaitingStaffAssignment || data?.staffConnectionUnavailable);
  const connected = data?.status === 'Connected';

  const reconnect = () => void action.run(async () => {
    const { authorizationUrl } = await start.mutateAsync();
    await leaveForConsent(authorizationUrl);
  }, { fallback: t('panels.reconnect.failed') });

  return (
    <PanelFrame
      action={action}
      loading={connection.isLoading}
      failed={connection.isError && { onRetry: () => void connection.refetch() }}
      title={t('panels.reconnect.title')}
      submitLabel={t('panels.reconnect.submit')}
      onSubmit={byStaff || connected ? undefined : reconnect}
    >
      {connected ? <PanelNote>{t('panels.reconnect.connected')}</PanelNote> : (
        <>
          <PanelNote tone="warn">{t('panels.reconnect.why')}</PanelNote>
          <PanelFacts facts={[Boolean(data?.lastSyncedAt) && { label: t('panels.reconnect.last'), value: formatRomeDateTime(data?.lastSyncedAt ?? '', i18n.language) }]} />
          <p className="text-sm">{t(byStaff ? 'panels.reconnect.byStaff' : 'panels.reconnect.how')}</p>
        </>
      )}
    </PanelFrame>
  );
}
