import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gdprApi } from '@/api/gdpr.api';
import { ERASURE_REASON } from '@/features/guests/lib/erasure-reason';
import { getProblemMessage } from '@/lib/api-errors';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelFacts, PanelNote } from '../panel-parts';
import { usePrivacyRequest } from './privacy-request';

export default function DataErasurePanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const { booking, data, error, retry } = usePrivacyRequest(item.bookingId ?? '', 'GuestDataErasureRequested');
  const [read, setRead] = useState(false);
  if (error || !booking || !data) return <PanelFrame loading={!error} failed={error && { error: getProblemMessage(error, t), onRetry: retry }} />;
  if (!data.requestId) return <PanelFrame><PanelNote>{t('panels.guests.privacy.closed')}</PanelNote></PanelFrame>;

  const { guestId, requestId, summary } = data;
  if (summary.hasOpenBookings) return <PanelFrame><PanelNote tone="warn" testId="erasure-blocked">{t('guests.gdprTab.openBookings')}</PanelNote></PanelFrame>;

  const remove = (anonymize: boolean) => {
    if (!read) {
      action.setError(t('panels.frame.completeFirst'));
      return;
    }
    void action.run(async () => {
      if (anonymize) await gdprApi.anonymizeData(guestId);
      else await gdprApi.deleteData(guestId, ERASURE_REASON);
      await gdprApi.completePortalRequest(guestId, requestId);
      return { title: t(anonymize ? 'panels.guests.erasure.anonymized' : 'panels.guests.erasure.erased') };
    }, { key: anonymize ? 'anonymize' : 'main' });
  };

  return (
    <PanelFrame action={action} submitLabel={t('guests.gdprTab.deleteConfirmLabel')} submitVariant="destructive" onSubmit={() => remove(false)}
      others={[{ label: t('guests.gdprTab.anonymizeConfirm'), onClick: () => remove(true), key: 'anonymize' }]}>
      <PanelFacts facts={[
        { label: t('panels.guests.erasure.personal'), value: t('panels.guests.erasure.now') },
        { label: t('panels.guests.erasure.fiscal'), value: t('panels.guests.erasure.byLaw') },
        { label: t('panels.guests.erasure.police'), value: t('panels.guests.erasure.receiptsOnly') },
      ]} />
      <PanelNote tone="warn">{t('panels.guests.erasure.final')}</PanelNote>
      <PanelCheck needed={!read} title={t('panels.guests.erasure.read')} checked={read} onChange={(event) => setRead(event.target.checked)} />
    </PanelFrame>
  );
}
