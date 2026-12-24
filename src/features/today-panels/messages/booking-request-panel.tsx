import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { bookingsApi } from '@/api/bookings.api';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { formatMoney } from '@/lib/money-format';
import { AutomationProposal } from '@/features/automation/automation-proposal';
import { useAutomationProposal } from '@/features/automation/use-automation-proposal';
import { stayRange } from '@/features/dashboard/lib/home-model';
import type { BookingApprovalRequest } from '@/types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelFacts, PanelNote } from '../panel-parts';

export default function BookingRequestPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const query = useQuery({ queryKey: ['today-panels', 'booking-requests', item.bookingId], queryFn: bookingsApi.getApprovalRequests, gcTime: 0, staleTime: Infinity });
  if (!query.data) return <PanelFrame loading={!query.isError} failed={query.isError && { error: getProblemMessage(query.error, t), onRetry: () => void query.refetch() }} />;
  const request = query.data.find(({ id }) => id === item.bookingId);
  return request ? <Answer request={request} /> : <PanelFrame><PanelNote>{t('panels.replies.request.answered')}</PanelNote></PanelFrame>;
}

function Answer({ request }: { request: BookingApprovalRequest }) {
  const { t, i18n } = useTranslation();
  const { setDirty } = usePanel();
  const action = usePanelAction();
  const proposal = useAutomationProposal('requests', request.id);
  const [declining, setDeclining] = useState(false);
  const [message, setMessage] = useState('');
  const name = `${request.guest.firstName} ${request.guest.lastName}`.trim();

  const accept = () => void action.run(async () => {
    await bookingsApi.approveRequest(request.id);
    return { title: t('panels.replies.request.accepted', { name }), body: t('panels.replies.request.acceptedBody') };
  }, { fallback: t('booking.requests.approveFailed') });
  const decline = () => void action.run(async () => {
    await bookingsApi.declineRequest(request.id, message.trim() ? { message: message.trim() } : {});
    return { title: t('panels.replies.request.declined', { name }), body: t('dashboard.todo.decline.description') };
  }, { fallback: t('booking.requests.declineFailed') });

  const summary = (
    <>
      <PanelAmount hint={t('panels.replies.request.total', { count: request.nights })}>{formatMoney(request.totalPrice, request.currency, i18n.language, t)}</PanelAmount>
      <PanelFacts facts={[
        { label: t('panels.replies.request.dates'), value: stayRange(request.checkInDate, request.checkOutDate, i18n.language) },
        { label: t('panels.replies.request.guests'), value: t('dashboard.today.guests', { count: request.numberOfGuests }) },
      ]} />
      <AutomationProposal kind="requests" subjectId={request.id} onUseText={proposal && !proposal.recommended ? (text) => { setMessage(text); setDeclining(true); setDirty(true); } : undefined} />
      {request.specialRequests?.trim() ? <PanelNote>{t('panels.frame.quote', { text: request.specialRequests })}</PanelNote> : null}
    </>
  );
  if (declining) {
    return (
      <PanelFrame action={action} submitLabel={t('booking.requests.confirmDecline')} submitVariant="destructive" onSubmit={decline}
        others={[{ label: t('panels.guests.back'), onClick: () => { action.setError(null); setDeclining(false); } }]}>
        {summary}
        <PanelNote>{t('dashboard.todo.decline.description')}</PanelNote>
        <PanelField label={t('booking.requests.declineMessageLabel')}>
          <Textarea rows={3} autoFocus value={message} maxLength={500} placeholder={t('booking.requests.declineMessagePlaceholder')} onChange={(event) => setMessage(event.target.value)} />
        </PanelField>
      </PanelFrame>
    );
  }
  return (
    <PanelFrame action={action} submitLabel={t('booking.requests.approve')} onSubmit={accept} others={[{ label: t('booking.requests.decline'), onClick: () => { action.setError(null); setDeclining(true); } }]}>
      {summary}
    </PanelFrame>
  );
}
