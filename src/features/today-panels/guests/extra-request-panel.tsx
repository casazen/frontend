import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { agreedTimeLabelKey, initialAgreedTime, isAgreedTime, priceOf, quantityOf, tabOfRequest, titleOf, whenOf } from '@/features/guest-requests/guest-request-model';
import { getProblemMessage } from '@/lib/api-errors';
import { invalidateGuestExtraRequests, useGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import { GUEST_EXTRA_DECLINE_REASONS, type GuestExtraDeclineReason, type GuestExtraRequest } from '@/types/guest-extra-request.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelFacts, PanelNote } from '../panel-parts';

const MESSAGE_MAX_LENGTH = 500;

export default function ExtraRequestPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const query = useGuestExtraRequest(item.row.source?.stayTask?.refId ?? '', true);
  if (!query.data) return <PanelFrame loading={query.isPending} failed={query.isError && { error: getProblemMessage(query.error, t), onRetry: () => void query.refetch() }} />;
  if (tabOfRequest(query.data) !== 'todo') return <PanelFrame><PanelNote>{t('panels.guests.extra.decided')}</PanelNote></PanelFrame>;
  return <Answer key={query.data.id} request={query.data} />;
}

function Answer({ request }: { request: GuestExtraRequest }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const action = usePanelAction();
  const [time, setTime] = useState(() => initialAgreedTime(request));
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<GuestExtraDeclineReason>('Date');
  const [message, setMessage] = useState('');
  const name = request.guestFirstName || request.guestName;
  const what = titleOf(request, t);

  const answer = (approve: boolean) => void action.run(async () => {
    if (approve) await guestExtraRequestsApi.approve(request.id, request.needsTime ? time : undefined);
    else await guestExtraRequestsApi.decline(request.id, { reason, message: message.trim() || undefined });
    void invalidateGuestExtraRequests(client, request.bookingId);
    return approve
      ? { title: t('panels.guests.extra.approved', { what }), body: t('panels.guests.extra.approvedBody', { name }) }
      : { title: t('panels.guests.extra.declined', { what }), body: t('panels.guests.extra.declinedBody', { name }) };
  });
  const turn = (next: boolean) => {
    action.setError(null);
    setDeclining(next);
  };

  const asked = (
    <>
      {request.guestNote ? <PanelNote><p className="text-muted-foreground">{request.guestName}</p><p>{t('panels.frame.quote', { text: request.guestNote })}</p></PanelNote> : null}
      <PanelFacts facts={[
        { label: what, value: priceOf(request, i18n.language, t) },
        { label: t('panels.guests.extra.when'), value: whenOf(request, i18n.language, t) },
        { label: t('panels.guests.extra.quantity'), value: quantityOf(request, i18n.language, t) },
      ]} />
    </>
  );

  return declining ? (
    <PanelFrame key="decline" action={action} submitLabel={t('guestRequests.decline.confirm')} submitVariant="danger-outline" onSubmit={() => answer(false)}
      others={[{ label: t('panels.guests.back'), onClick: () => turn(false) }]}>
      {asked}
      <PanelChoices legend={t('guestRequests.decline.reasonLegend')}>
        {GUEST_EXTRA_DECLINE_REASONS.map((value) => (
          <ChoiceCard key={value} name="decline-reason" value={value} title={t(`guestRequests.decline.reasons.${value}`)} checked={reason === value} onChange={() => setReason(value)} />
        ))}
      </PanelChoices>
      <PanelField label={t('guestRequests.decline.messageLabel')} optional>
        <Textarea rows={3} value={message} maxLength={MESSAGE_MAX_LENGTH} onChange={(event) => setMessage(event.target.value)} />
      </PanelField>
    </PanelFrame>
  ) : (
    <PanelFrame key="approve" action={action} submitLabel={t('panels.guests.extra.approve')} onSubmit={() => answer(true)}
      others={[{ label: t('guestRequests.decline.confirm'), onClick: () => turn(true), key: 'decline' }]}>
      {asked}
      {request.needsTime ? (
        <PanelField label={t(agreedTimeLabelKey(request))} needed={!isAgreedTime(time)}>
          <Input type="time" className="h-11 w-40" value={time} onChange={(event) => setTime(event.target.value)} />
        </PanelField>
      ) : null}
    </PanelFrame>
  );
}
