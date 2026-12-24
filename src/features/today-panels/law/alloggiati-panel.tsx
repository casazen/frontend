import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { Input } from '@/components/ui/input';
import { canRetryWrite, guestErrorKey, guestsToCorrect, placeFieldsOf, stayChannelViewOf } from '@/features/alloggiati/alloggiati-channel-manager';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';
import { useAlloggiatiGuestSummary, useAlloggiatiStatus } from '@/queries/use-alloggiati';
import type { AlloggiatiGuestSummaryDto, AlloggiatiStatusDto } from '@/types/alloggiati.types';
import { GuestRow } from '../guest-row';
import { guestNameOf } from '../guest-rows';
import { KnownPanelError } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelNote } from '../panel-parts';
import { StayGuestsPanel } from '../stay-guests-panel';
import { ReceiptUpload } from './receipt-upload';

const REFUSED = new Set(['Rifiutato', 'Errore', 'PartiallyAccepted']);
const TO_SEND = new Set(['DaInviare', 'DaInviareManualmente', ...REFUSED]);

export default function AlloggiatiPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const bookingId = item.bookingId ?? '';
  const status = useAlloggiatiStatus(bookingId);
  const summary = useAlloggiatiGuestSummary(bookingId, { gcTime: 0 });
  const [receipt, setReceipt] = useState(false);
  const failed = [status, summary].find((query) => query.isError && !query.data);
  if (!status.data || !summary.data) {
    return <PanelFrame loading={!failed} failed={failed && { error: getProblemMessage(failed.error, t), onRetry: () => void failed.refetch() }} />;
  }
  const view = stayChannelViewOf(status.data);
  const read = { bookingId, status: status.data, summary: summary.data, refresh: async () => { await Promise.all([status.refetch(), summary.refetch()]); } };
  if (view === 'toCorrect') return <ChannelManagerRefusal {...read} />;
  if (receipt || view === 'receiptMissing' || status.data.status === 'SentReceiptPending') {
    return <ReceiptUpload onBack={receipt ? () => setReceipt(false) : undefined} />;
  }
  if (!TO_SEND.has(status.data.status)) {
    return <PanelFrame><PanelNote testId="alloggiati-waiting">{t(status.data.status === 'ToVerify' ? 'panels.law.send.toVerify' : 'panels.law.send.nothing')}</PanelNote></PanelFrame>;
  }
  if (REFUSED.has(status.data.status) || !summary.data.exportReady) return <Correction {...read} />;
  return status.data.directSubmission ? <DirectSend {...read} onReceipt={() => setReceipt(true)} /> : <SendByHand {...read} onReceipt={() => setReceipt(true)} />;
}

interface StayRead {
  bookingId: string;
  status: AlloggiatiStatusDto;
  summary: AlloggiatiGuestSummaryDto;
  refresh: () => Promise<void>;
}

/** The channel manager did not take some guests: which one, why, and that guest open. */
function ChannelManagerRefusal({ bookingId, status, summary }: StayRead) {
  const { t } = useTranslation();
  const refused = guestsToCorrect(status);
  const nameAt = (position: number) => {
    const row = summary.guests.find((guest) => guest.position === position);
    return (row && guestNameOf(row)) || t('panels.guests.guestNumber', { number: position + 1 });
  };
  const fieldsOf = (named: string | null) => {
    const fields = placeFieldsOf(named).map((field) => t(`alloggiati.channelManager.field.${field}`));
    return fields.length > 0 ? fields.join(', ') : t('alloggiati.channelManager.field.unknown');
  };

  const retry = async () => {
    let answer = await alloggiatiApi.getStatus(bookingId);
    if (canRetryWrite(answer)) answer = await alloggiatiApi.retryOctorateWrite(bookingId);
    if (answer.status === 'ChannelManagerWriteFailed') {
      const still = guestsToCorrect(answer)[0];
      throw new KnownPanelError(still ? `${nameAt(still.position)}: ${t(guestErrorKey(still.errorCode), { fields: fieldsOf(still.errorFields) })}` : t('panels.law.channel.stillRefused'));
    }
    return answer.status === 'EntrustedToChannelManager'
      ? { title: t('panels.law.channel.done'), body: t('panels.law.channel.doneBody') }
      : { title: t('panels.law.channel.saved'), body: t('panels.law.channel.savedBody') };
  };

  return (
    <StayGuestsPanel bookingId={bookingId} submitLabel={t('panels.law.channel.submit')} afterSave={retry} open={refused.map((guest) => guest.position)}
      intro={() => (
        <PanelNote tone="warn" testId="channel-manager-reason">
          {refused.length === 0 ? t('panels.law.channel.stillRefused') : refused.map((guest) => (
            <p key={guest.position}>{nameAt(guest.position)}: {t(guestErrorKey(guest.errorCode), { fields: fieldsOf(guest.errorFields) })}</p>
          ))}
        </PanelNote>
      )} />
  );
}

async function sendNow(bookingId: string) {
  const answer = await alloggiatiApi.send(bookingId);
  return answer.status;
}

function Correction({ bookingId, status, refresh }: StayRead) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const refused = REFUSED.has(status.status);
  const rejected = (status.directGuests ?? []).filter((guest) => guest.outcome.toLowerCase() === 'rejected').map((guest) => guest.position);

  const send = async () => {
    const [saved, answered] = await Promise.all([alloggiatiApi.getGuestSummary(bookingId), alloggiatiApi.getStatus(bookingId)]);
    if (!saved.exportReady) throw new KnownPanelError(t('panels.law.send.notReady'));
    if (!answered.directSubmission) {
      await refresh();
      return;
    }
    await sendNow(bookingId);
    return { title: t('panels.law.send.done', { name: item.stay?.guestName }), body: t('panels.law.send.doneBody') };
  };

  return (
    <StayGuestsPanel bookingId={bookingId} submitLabel={t(status.directSubmission ? 'panels.law.send.correct' : 'panels.law.send.correctByHand')} afterSave={send} open={rejected}
      intro={() => refused
        ? <PanelNote tone="warn" testId="alloggiati-refused">{status.errorCode ? t('panels.law.send.refusedWith', { code: status.errorCode }) : t('panels.law.send.refused')}</PanelNote>
        : <PanelNote>{t('panels.law.send.incomplete')}</PanelNote>} />
  );
}

function DirectSend({ bookingId, summary, onReceipt }: StayRead & { onReceipt: () => void }) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const [checked, setChecked] = useState(false);
  const send = () => void action.run(async () => {
    await sendNow(bookingId);
    return { title: t('panels.law.send.done', { name: item.stay?.guestName }), body: t('panels.law.send.doneBody') };
  });
  return (
    <PanelFrame action={action} submitLabel={t('panels.law.send.submit')} onSubmit={send} others={[{ label: t('panels.law.send.haveReceipt'), onClick: onReceipt, key: 'receipt' }]}>
      <div className="space-y-2">{summary.guests.map((row) => <GuestRow key={row.position} row={row} />)}</div>
      <PanelCheck needed={!checked} title={t('panels.law.send.check')} description={t('panels.law.send.checkHint')} checked={checked} onChange={(event) => setChecked(event.target.checked)} />
    </PanelFrame>
  );
}

function SendByHand({ bookingId, summary, onReceipt }: StayRead & { onReceipt: () => void }) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const today = todayInRome();
  const [sentOn, setSentOn] = useState(today);
  const [sent, setSent] = useState(false);
  const arrival = summary.arrivalDate.slice(0, 10);
  const validDay = sentOn >= arrival && sentOn <= today;

  const download = () => void action.run(async () => saveBlobAs(await alloggiatiApi.downloadRecordFile(bookingId), `alloggiati-${bookingId}.txt`), { key: 'download' });
  const declare = () => void action.run(async () => {
    await alloggiatiApi.markSentManually(bookingId, { sentOn });
    return { title: t('panels.law.send.markedDone', { name: item.stay?.guestName }), body: t('panels.law.send.markedBody') };
  });

  return (
    <PanelFrame action={action} submitLabel={t('panels.law.send.markSent')} onSubmit={declare}
      others={[{ label: t('alloggiati.recordFile.download'), onClick: download, key: 'download' }, { label: t('panels.law.send.haveReceipt'), onClick: onReceipt, key: 'receipt' }]}>
      <PanelNote>{t('panels.law.send.byHand')}</PanelNote>
      <div className="space-y-2">{summary.guests.map((row) => <GuestRow key={row.position} row={row} />)}</div>
      <PanelCheck needed={!sent} title={t('panels.law.send.sentCheck')} checked={sent} onChange={(event) => setSent(event.target.checked)} />
      <PanelField label={t('panels.law.send.sentOn')} needed={!validDay} error={validDay ? undefined : t('panels.law.send.sentOnInvalid')}>
        <Input type="date" className="h-11 w-48" min={arrival} max={today} value={sentOn} onChange={(event) => setSentOn(event.target.value)} />
      </PanelField>
    </PanelFrame>
  );
}
