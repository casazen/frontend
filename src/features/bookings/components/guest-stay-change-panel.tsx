import { Calendar, Clock } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { hostStayChangeApi } from '@/api/stay-change.api';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import type { Booking } from '@/types';
import { StayChangeFacts } from './stay-change-facts';
import { useStayChangeRows } from './use-stay-change-rows';
import { StayOfferPanel } from './stay-offer-panel';

export function GuestStayChangePanel({ booking, onApproved }: { booking: Pick<Booking, 'id' | 'checkInDate' | 'checkOutDate'>; onApproved: () => void }) {
  const bookingId = booking.id;
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: ['guest-stay-change', bookingId],
    queryFn: () => hostStayChangeApi.get(bookingId),
    retry: false,
    refetchInterval: 30000,
  });
  const decision = useMutation({
    mutationFn: (action: 'approve' | 'decline') => hostStayChangeApi.decide(bookingId, query.data!.pending!.id, action),
    onSuccess: (_, action) => {
      void query.refetch();
      if (action === 'approve') onApproved();
    },
  });
  const rows = useStayChangeRows(booking);
  const change = query.data?.pending;
  if (!change) {
    return (
      <>
        {decision.isSuccess && decision.variables === 'approve' ? <p role="status">{t('guestPortal.host.stayChangeApproved')}</p> : null}
        {query.data && <StayOfferPanel booking={booking} state={query.data} onAccepted={onApproved} reread={query.refetch} />}
      </>
    );
  }
  return (
    <InfoCard divided title={t('bookingWorkspace.portal.stayChange')} data-testid="booking-stay-change"
      status={<StatusPill tone="warning" icon={Clock}>{t('bookingWorkspace.portal.toDecide')}</StatusPill>}>
      <NoticeBar tone="info" icon={Calendar}>{t('bookingWorkspace.portal.stayChangeAsked')}</NoticeBar>
      <StayChangeFacts rows={rows(change)} />
      <div className="flex flex-wrap justify-end gap-2 max-md:*:flex-1">
        <Button size="sm" className="pointer-coarse:min-h-11 max-md:border-danger-border max-md:text-danger-foreground" variant="outline" disabled={decision.isPending} onClick={() => decision.mutate('decline')}>{t('guestPortal.host.stayChangeDecline')}</Button>
        <Button size="sm" className="pointer-coarse:min-h-11 max-md:bg-[var(--ink-700)] max-md:hover:bg-[var(--ink-800)]" disabled={decision.isPending} onClick={() => decision.mutate('approve')}>{t('guestPortal.host.stayChangeApprove')}</Button>
      </div>
      {decision.isError && <NoticeBar tone="danger">{t('guestPortal.host.stayChangeError')}</NoticeBar>}
    </InfoCard>
  );
}
