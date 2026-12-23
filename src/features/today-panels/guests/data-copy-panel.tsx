import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gdprApi } from '@/api/gdpr.api';
import { getProblemMessage } from '@/lib/api-errors';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelFacts, PanelNote } from '../panel-parts';
import { saveGuestData, usePrivacyRequest } from './privacy-request';

export default function DataCopyPanel() {
  const { t } = useTranslation();
  const { item, setDirty } = usePanel();
  const action = usePanelAction();
  const { booking, data, error, retry } = usePrivacyRequest(item.bookingId ?? '', 'GuestDataCopyRequested');
  const [downloaded, setDownloaded] = useState(false);
  const [samePerson, setSamePerson] = useState(false);
  if (error || !booking || !data) return <PanelFrame loading={!error} failed={error && { error: getProblemMessage(error, t), onRetry: retry }} />;
  if (!data.requestId) return <PanelFrame><PanelNote>{t('panels.guests.privacy.closed')}</PanelNote></PanelFrame>;

  const { guestId, requestId } = data;
  const name = item.stay?.guestName ?? `${booking.guest.firstName} ${booking.guest.lastName}`;
  const download = () => void action.run(async () => {
    saveGuestData(guestId, await gdprApi.exportData(guestId));
    setDownloaded(true);
    setDirty(true);
  }, { key: downloaded ? 'download' : 'main' });
  const delivered = () => void action.run(async () => {
    await gdprApi.completePortalRequest(guestId, requestId);
    return { title: t('panels.guests.copy.done', { name }) };
  });

  return (
    <PanelFrame action={action} submitLabel={t(downloaded ? 'panels.guests.copy.submit' : 'panels.guests.copy.download')} onSubmit={downloaded ? delivered : download}
      others={downloaded ? [{ label: t('panels.guests.copy.again'), onClick: download, key: 'download' }] : []}>
      <PanelFacts facts={[
        { label: t('panels.guests.copy.contains'), value: t('panels.guests.copy.contents') },
        { label: t('panels.guests.copy.format'), value: 'JSON' },
        { label: t('panels.guests.copy.sendTo'), value: booking.guest.email },
      ]} />
      <PanelNote>{t(downloaded ? 'panels.guests.copy.nowSend' : 'panels.guests.copy.why')}</PanelNote>
      <PanelCheck needed={!samePerson} title={t('panels.guests.copy.samePerson')} checked={samePerson} onChange={(event) => setSamePerson(event.target.checked)} />
    </PanelFrame>
  );
}
